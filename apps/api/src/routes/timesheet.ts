import {
  addDays,
  localDate,
  startOfWeek,
  timesheetCellInput,
  timesheetQuery,
  zonedTime,
  type Timesheet,
  type TimesheetRow,
} from '@tt/shared';
import { and, eq, gte, isNull, lt } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { timeEntries } from '../db/schema/index.ts';
import type { Deps } from '../deps.ts';
import { badRequest } from '../errors.ts';
import { checkProject, checkTask } from './entries.ts';

const MINUTE = 60_000;

/** The weekly grid: rows are project/task, columns are the 7 days of YOUR week, in YOUR time zone. */
export async function timesheetRoutes(app: FastifyInstance, { db }: Deps) {
  app.get('/timesheet', async (request): Promise<Timesheet> => {
    const { timezone, weekStart, id: userId } = request.user;
    const { week } = timesheetQuery.parse(request.query);
    const first = startOfWeek(week, weekStart);
    const days = Array.from({ length: 7 }, (_, i) => addDays(first, i));

    const entries = await db
      .select({
        projectId: timeEntries.projectId,
        taskId: timeEntries.taskId,
        startedAt: timeEntries.startedAt,
        endedAt: timeEntries.endedAt,
        source: timeEntries.source,
      })
      .from(timeEntries)
      .where(
        and(
          eq(timeEntries.userId, userId),
          // Local midnight to local midnight: with daylight saving time, a week can be 167 or 169 hours.
          gte(timeEntries.startedAt, zonedTime(days[0]!, '00:00', timezone)),
          lt(timeEntries.startedAt, zonedTime(addDays(first, 7), '00:00', timezone)),
        ),
      );

    // Sum milliseconds per row and day; round to minutes only at the end.
    const rows = new Map<string, { row: TimesheetRow; total: number[]; locked: number[] }>();
    const now = Date.now();
    for (const e of entries) {
      const key = `${e.projectId}/${e.taskId}`;
      if (!rows.has(key)) {
        const row = { projectId: e.projectId, taskId: e.taskId, minutes: [], lockedMinutes: [] };
        rows.set(key, { row, total: Array(7).fill(0), locked: Array(7).fill(0) });
      }
      const r = rows.get(key)!;
      // An entry belongs to the day it started on, even if it runs past midnight.
      const day = days.indexOf(localDate(e.startedAt, timezone));
      const ms = (e.endedAt?.getTime() ?? now) - e.startedAt.getTime();
      r.total[day] += ms;
      if (e.source !== 'timesheet') r.locked[day] += ms;
    }
    return {
      days,
      rows: [...rows.values()].map(({ row, total, locked }) => ({
        ...row,
        minutes: total.map((ms) => Math.round(ms / MINUTE)),
        lockedMinutes: locked.map((ms) => Math.round(ms / MINUTE)),
      })),
    };
  });

  /**
   * Sets a cell's total. The cell's own 'timesheet' entry holds the difference between the total
   * and the time already tracked there; timer and manual entries are never touched.
   */
  app.put('/timesheet/cell', async (request, reply) => {
    const me = request.user;
    const { date, projectId, taskId, minutes } = timesheetCellInput.parse(request.body);
    const billable = await checkProject(db, me, projectId);
    if (taskId) await checkTask(db, taskId, projectId);

    const dayStart = zonedTime(date, '00:00', me.timezone);
    const sameCell = and(
      eq(timeEntries.userId, me.id),
      eq(timeEntries.projectId, projectId),
      taskId ? eq(timeEntries.taskId, taskId) : isNull(timeEntries.taskId),
      gte(timeEntries.startedAt, dayStart),
      lt(timeEntries.startedAt, zonedTime(addDays(date, 1), '00:00', me.timezone)),
    );

    await db.transaction(async (tx) => {
      const entries = await tx
        .select({
          id: timeEntries.id,
          startedAt: timeEntries.startedAt,
          endedAt: timeEntries.endedAt,
          source: timeEntries.source,
        })
        .from(timeEntries)
        .where(sameCell);
      const own = entries.filter((e) => e.source === 'timesheet');
      const lockedMs = entries
        .filter((e) => e.source !== 'timesheet')
        .reduce((sum, e) => sum + (e.endedAt?.getTime() ?? Date.now()) - e.startedAt.getTime(), 0);
      const locked = Math.round(lockedMs / MINUTE);
      if (minutes < locked) {
        throw badRequest(
          `This day already has ${locked} min from the timer; the cell can't go lower`,
        );
      }

      // Normally 0 or 1; anything more (say, from two tabs) is merged into the first.
      for (const extra of own.slice(1)) {
        await tx.delete(timeEntries).where(eq(timeEntries.id, extra.id));
      }
      const extraMinutes = minutes - locked;
      if (extraMinutes === 0) {
        if (own[0]) await tx.delete(timeEntries).where(eq(timeEntries.id, own[0].id));
      } else if (own[0]) {
        await tx
          .update(timeEntries)
          .set({ endedAt: new Date(own[0].startedAt.getTime() + extraMinutes * MINUTE) })
          .where(eq(timeEntries.id, own[0].id));
      } else {
        await tx.insert(timeEntries).values({
          userId: me.id,
          projectId,
          taskId,
          billable,
          startedAt: dayStart,
          endedAt: new Date(dayStart.getTime() + extraMinutes * MINUTE),
          source: 'timesheet',
        });
      }
    });
    return reply.code(204).send();
  });
}
