import {
  createEntryInput,
  entriesQuery,
  startTimerInput,
  updateEntryInput,
  type SavedEntry,
  type TimeEntry,
  type TimerState,
  type User,
} from '@tt/shared';
import { and, desc, eq, gt, gte, inArray, isNull, lt, ne, or } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { projectAccess } from '../auth/permissions.ts';
import { projects, tags, tasks, timeEntries, timeEntryTags } from '../db/schema/index.ts';
import type { Db } from '../db/client.ts';
import type { Deps } from '../deps.ts';
import { badRequest, HttpError, notFound } from '../errors.ts';
import { idParams } from './params.ts';

export const entryColumns = {
  id: timeEntries.id,
  description: timeEntries.description,
  projectId: timeEntries.projectId,
  taskId: timeEntries.taskId,
  billable: timeEntries.billable,
  startedAt: timeEntries.startedAt,
  endedAt: timeEntries.endedAt,
  source: timeEntries.source,
};

type EntryRow = Omit<TimeEntry, 'tagIds' | 'startedAt' | 'endedAt'> & {
  startedAt: Date;
  endedAt: Date | null;
};

const MAX_RANGE_DAYS = 92;

// ---------- checks shared with the timesheet ----------

/** The project must be visible to you and not archived. Returns its billable default. */
export async function checkProject(db: Db, user: User, projectId: string): Promise<boolean> {
  await projectAccess(db, user, projectId); // 404 if it doesn't exist or is hidden from you
  const [project] = await db
    .select({ archived: projects.archived, billable: projects.billable })
    .from(projects)
    .where(eq(projects.id, projectId));
  if (project!.archived) throw badRequest('This project is archived');
  return project!.billable;
}

/** A task needs a project, must belong to it, and must not be archived. */
export async function checkTask(db: Db, taskId: string, projectId: string | null): Promise<void> {
  if (!projectId) throw badRequest('Pick a project for this task');
  const [task] = await db
    .select({ projectId: tasks.projectId, archived: tasks.archived })
    .from(tasks)
    .where(eq(tasks.id, taskId));
  if (task?.projectId !== projectId) throw badRequest('This task is not part of the project');
  if (task.archived) throw badRequest('This task is archived');
}

async function checkTags(db: Db, tagIds: string[]): Promise<void> {
  if (tagIds.length === 0) return;
  const found = await db
    .select({ id: tags.id })
    .from(tags)
    .where(and(inArray(tags.id, tagIds), eq(tags.archived, false)));
  if (found.length !== tagIds.length) throw badRequest('Unknown or archived tag');
}

// ---------- routes ----------

/** Your own time entries and your timer. Editing other people's time comes in Phase 6. */
export async function entryRoutes(app: FastifyInstance, { db }: Deps) {
  /** Adds tag ids and turns Dates into ISO strings. */
  async function withTags(rows: EntryRow[]): Promise<TimeEntry[]> {
    const links = rows.length
      ? await db
          .select()
          .from(timeEntryTags)
          .where(
            inArray(
              timeEntryTags.entryId,
              rows.map((r) => r.id),
            ),
          )
      : [];
    return rows.map((r) => ({
      ...r,
      startedAt: r.startedAt.toISOString(),
      endedAt: r.endedAt?.toISOString() ?? null,
      tagIds: links.filter((l) => l.entryId === r.id).map((l) => l.tagId),
    }));
  }

  /** Your other entries whose time overlaps this one. A running timer has no end yet: it overlaps. */
  async function overlapsOf(userId: string, entry: EntryRow): Promise<TimeEntry[]> {
    // Timesheet entries only carry a duration (they all start at midnight), so they never overlap.
    if (entry.source === 'timesheet') return [];
    const end = entry.endedAt ?? new Date();
    const rows = await db
      .select(entryColumns)
      .from(timeEntries)
      .where(
        and(
          eq(timeEntries.userId, userId),
          ne(timeEntries.id, entry.id),
          ne(timeEntries.source, 'timesheet'),
          lt(timeEntries.startedAt, end),
          // Column helpers like gt() convert Dates for the driver; a raw sql`` template would not.
          or(isNull(timeEntries.endedAt), gt(timeEntries.endedAt, entry.startedAt)),
        ),
      );
    return withTags(rows);
  }

  async function saved(userId: string, row: EntryRow): Promise<SavedEntry> {
    const [entry] = await withTags([row]);
    return { ...entry!, overlaps: await overlapsOf(userId, row) };
  }

  // ---------- reading ----------

  app.get('/time-entries', async (request): Promise<TimeEntry[]> => {
    const { from, to } = entriesQuery.parse(request.query);
    const days = (to.getTime() - from.getTime()) / 86_400_000;
    if (days <= 0 || days > MAX_RANGE_DAYS) {
      throw badRequest(`Pick a range of 1 to ${MAX_RANGE_DAYS} days`);
    }
    const rows = await db
      .select(entryColumns)
      .from(timeEntries)
      .where(
        and(
          eq(timeEntries.userId, request.user.id),
          gte(timeEntries.startedAt, from),
          lt(timeEntries.startedAt, to),
        ),
      )
      .orderBy(desc(timeEntries.startedAt));
    return withTags(rows);
  });

  app.get('/timer', async (request): Promise<TimerState> => {
    const [row] = await db
      .select(entryColumns)
      .from(timeEntries)
      .where(and(eq(timeEntries.userId, request.user.id), isNull(timeEntries.endedAt)));
    return {
      entry: row ? (await withTags([row]))[0]! : null,
      serverNow: new Date().toISOString(),
    };
  });

  // ---------- the timer ----------

  app.post('/timer/start', async (request, reply) => {
    const me = request.user;
    const input = startTimerInput.parse(request.body ?? {}); // no body = start with nothing chosen
    const tagIds = [...new Set(input.tagIds)];
    const projectBillable = input.projectId ? await checkProject(db, me, input.projectId) : false;
    if (input.taskId) await checkTask(db, input.taskId, input.projectId);
    await checkTags(db, tagIds);

    const now = new Date();
    try {
      const row = await db.transaction(async (tx) => {
        // A running timer stops at the exact moment the new one starts: no gap, no overlap.
        await tx
          .update(timeEntries)
          .set({ endedAt: now })
          .where(and(eq(timeEntries.userId, me.id), isNull(timeEntries.endedAt)));
        const [entry] = await tx
          .insert(timeEntries)
          .values({
            userId: me.id,
            description: input.description,
            projectId: input.projectId,
            taskId: input.taskId,
            billable: input.billable ?? projectBillable,
            startedAt: now,
            source: 'timer',
          })
          .returning(entryColumns);
        if (tagIds.length) {
          await tx
            .insert(timeEntryTags)
            .values(tagIds.map((tagId) => ({ entryId: entry!.id, tagId })));
        }
        return entry!;
      });
      return reply.code(201).send(await saved(me.id, row));
    } catch (error) {
      // Two tabs started a timer at the same moment: the one-running-timer index refused the second.
      if ((error as { cause?: { code?: string } }).cause?.code === '23505') {
        throw new HttpError(409, 'timer_running', 'A timer was just started elsewhere. Try again.');
      }
      throw error;
    }
  });

  app.post('/timer/stop', async (request) => {
    const [row] = await db
      .update(timeEntries)
      .set({ endedAt: new Date() })
      .where(and(eq(timeEntries.userId, request.user.id), isNull(timeEntries.endedAt)))
      .returning(entryColumns);
    if (!row) throw notFound('No timer is running');
    return saved(request.user.id, row);
  });

  // ---------- manual entries, edit, delete ----------

  app.post('/time-entries', async (request, reply) => {
    const me = request.user;
    const input = createEntryInput.parse(request.body);
    const tagIds = [...new Set(input.tagIds)];
    const projectBillable = input.projectId ? await checkProject(db, me, input.projectId) : false;
    if (input.taskId) await checkTask(db, input.taskId, input.projectId);
    await checkTags(db, tagIds);

    const row = await db.transaction(async (tx) => {
      const [entry] = await tx
        .insert(timeEntries)
        .values({
          userId: me.id,
          description: input.description,
          projectId: input.projectId,
          taskId: input.taskId,
          billable: input.billable ?? projectBillable,
          startedAt: input.startedAt,
          endedAt: input.endedAt,
          source: 'manual',
        })
        .returning(entryColumns);
      if (tagIds.length) {
        await tx
          .insert(timeEntryTags)
          .values(tagIds.map((tagId) => ({ entryId: entry!.id, tagId })));
      }
      return entry!;
    });
    return reply.code(201).send(await saved(me.id, row));
  });

  app.patch('/time-entries/:id', async (request) => {
    const me = request.user;
    const { id } = idParams.parse(request.params);
    const input = updateEntryInput.parse(request.body);
    const [existing] = await db
      .select(entryColumns)
      .from(timeEntries)
      .where(and(eq(timeEntries.id, id), eq(timeEntries.userId, me.id)));
    if (!existing) throw notFound('Entry not found');

    // Check the entry as it will be after the change, not just the fields that were sent.
    const next = { ...existing, ...input };
    if (next.endedAt && next.endedAt <= next.startedAt) {
      throw badRequest('The end must be after the start');
    }
    if (!next.endedAt && next.startedAt > new Date()) {
      throw badRequest("A running timer can't start in the future");
    }
    // Only newly chosen values must be usable: an old entry may keep its now-archived project.
    if (input.projectId && input.projectId !== existing.projectId) {
      await checkProject(db, me, input.projectId);
    }
    const taskChanged = 'taskId' in input || 'projectId' in input;
    if (next.taskId && taskChanged) await checkTask(db, next.taskId, next.projectId);
    const tagIds = input.tagIds && [...new Set(input.tagIds)];
    if (tagIds) await checkTags(db, tagIds);

    const { tagIds: _, ...fields } = input;
    const row = await db.transaction(async (tx) => {
      const [entry] = Object.keys(fields).length
        ? await tx
            .update(timeEntries)
            .set(fields)
            .where(eq(timeEntries.id, id))
            .returning(entryColumns)
        : [existing];
      if (tagIds) {
        await tx.delete(timeEntryTags).where(eq(timeEntryTags.entryId, id));
        if (tagIds.length) {
          await tx.insert(timeEntryTags).values(tagIds.map((tagId) => ({ entryId: id, tagId })));
        }
      }
      return entry!;
    });
    return saved(me.id, row);
  });

  app.delete('/time-entries/:id', async (request, reply) => {
    const { id } = idParams.parse(request.params);
    const [deleted] = await db
      .delete(timeEntries)
      .where(and(eq(timeEntries.id, id), eq(timeEntries.userId, request.user.id)))
      .returning({ id: timeEntries.id });
    if (!deleted) throw notFound('Entry not found');
    return reply.code(204).send();
  });
}
