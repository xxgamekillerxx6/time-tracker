import {
  addDays,
  formatDuration,
  localDate,
  parseDuration,
  startOfWeek,
  type Timesheet,
  type TimesheetRow,
} from '@tt/shared';
import { useState } from 'react';
import { api } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { useAction, useData } from '../hooks.ts';
import { useLive } from '../live.ts';
import { ProjectPicker, useCatalog, type Catalog } from '../pickers.tsx';

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);

/** The weekly grid: one row per project/task, one column per day. Cells save when you leave them. */
export function TimesheetPage() {
  const user = useAuth().user!;
  const catalog = useCatalog();
  const today = localDate(new Date(), user.timezone);
  const [week, setWeek] = useState(() => startOfWeek(today, user.weekStart));
  const sheet = useData<Timesheet>(`/timesheet?week=${week}`);
  const action = useAction();
  const [invalid, setInvalid] = useState<string | null>(null);
  /** Rows added with "Add row" that have no time yet, so the server doesn't know them. */
  const [newRows, setNewRows] = useState<TimesheetRow[]>([]);
  useLive(sheet.reload);

  // Sorted by name: the server returns rows in no particular order, and rows mustn't jump around.
  const rows = [
    ...(sheet.data?.rows ?? []),
    ...newRows.filter(
      (n) => !sheet.data?.rows.some((r) => r.projectId === n.projectId && r.taskId === n.taskId),
    ),
  ].sort((a, b) => sortKey(a, catalog).localeCompare(sortKey(b, catalog)));
  const days = sheet.data?.days ?? [];

  function setCell(row: TimesheetRow, day: number, minutes: number) {
    setInvalid(null);
    action
      .run(() =>
        api.put('/timesheet/cell', {
          date: days[day],
          projectId: row.projectId,
          taskId: row.taskId,
          minutes,
        }),
      )
      .then(() => sheet.reload()); // reload on failure too: the cell shows the real value again
  }

  function goTo(newWeek: string) {
    setWeek(newWeek);
    setNewRows([]);
  }

  return (
    <>
      <h1>Timesheet</h1>
      <div className="toolbar">
        <button onClick={() => goTo(addDays(week, -7))} aria-label="Previous week">
          ‹
        </button>
        <button onClick={() => goTo(startOfWeek(today, user.weekStart))}>This week</button>
        <button onClick={() => goTo(addDays(week, 7))} aria-label="Next week">
          ›
        </button>
        <strong>{days.length ? `${shortDate(days[0]!)} – ${shortDate(days[6]!)}` : ''}</strong>
      </div>
      {(invalid ?? action.error ?? sheet.error) && (
        <p className="error" role="alert">
          {invalid ?? action.error ?? sheet.error}
        </p>
      )}

      <div className="scroll">
        <table className="timesheet">
          <thead>
            <tr>
              <th>Project</th>
              {days.map((day) => (
                <th key={day} className={day === today ? 'today' : undefined}>
                  {shortDate(day)}
                </th>
              ))}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.projectId}/${row.taskId}`}>
                <td>{rowLabel(row, catalog)}</td>
                {row.minutes.map((minutes, day) => (
                  <td key={days[day]}>
                    <input
                      key={minutes} // the server's value resets the field after every save
                      className="cell"
                      aria-label={`${rowLabel(row, catalog)}, ${days[day]}`}
                      defaultValue={minutes ? formatDuration(minutes) : ''}
                      // Entries without a project can't be set here: the timesheet needs one.
                      readOnly={!row.projectId}
                      title={
                        row.lockedMinutes[day]
                          ? `${formatDuration(row.lockedMinutes[day]!)} from the timer`
                          : undefined
                      }
                      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                      onBlur={(e) => {
                        const text = e.target.value.trim();
                        const typed = text === '' ? 0 : parseDuration(text);
                        if (typed === null) {
                          e.target.value = minutes ? formatDuration(minutes) : '';
                          setInvalid(`"${text}" isn't a duration. Try 2h, 1:30 or 1.5.`);
                        } else if (typed !== minutes) {
                          setCell(row, day, typed);
                        }
                      }}
                    />
                  </td>
                ))}
                <td>
                  <strong>{formatDuration(sum(row.minutes))}</strong>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              {days.map((day, i) => (
                <td key={day}>{formatDuration(sum(rows.map((r) => r.minutes[i] ?? 0)))}</td>
              ))}
              <td>
                <strong>{formatDuration(sum(rows.flatMap((r) => r.minutes)))}</strong>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="row add-row">
        <ProjectPicker
          catalog={catalog}
          projectId={null}
          taskId={null}
          required
          onChange={(projectId, taskId) =>
            setNewRows([
              ...newRows,
              { projectId, taskId, minutes: Array(7).fill(0), lockedMinutes: Array(7).fill(0) },
            ])
          }
        />
        <span className="muted">← add a row, then type durations like 2h, 1:30 or 1.5</span>
      </div>
    </>
  );
}

function rowLabel(row: TimesheetRow, catalog: Catalog) {
  const project = catalog.projects.find((p) => p.id === row.projectId);
  const task = catalog.tasks.find((t) => t.id === row.taskId);
  if (!project) return row.projectId ? '…' : '(no project)';
  return task ? `${project.name} › ${task.name}` : project.name;
}

/** Entries without a project go last. */
const sortKey = (row: TimesheetRow, catalog: Catalog) =>
  (row.projectId ? '0' : '1') + rowLabel(row, catalog);

/** "2026-12-08" → "Tue 8 Dec" */
function shortDate(day: string) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}
