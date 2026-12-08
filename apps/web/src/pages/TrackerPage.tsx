import {
  addDays,
  formatDuration,
  localDate,
  localTime,
  startOfWeek,
  zonedTime,
  type SavedEntry,
  type TimeEntry,
  type TimerState,
} from '@tt/shared';
import { useEffect, useState, type ReactNode } from 'react';
import { api } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { Placeholder } from '../components.tsx';
import { useAction, useData } from '../hooks.ts';
import { useLive } from '../live.ts';
import { BillableToggle, ProjectPicker, TagPicker, useCatalog, type Catalog } from '../pickers.tsx';
import { TrackerBar } from './TrackerBar.tsx';

/** The API serves at most 92 days at once. */
const MAX_WEEKS = 13;

const minutesOf = (e: TimeEntry) =>
  Math.round(((e.endedAt ? Date.parse(e.endedAt) : Date.now()) - Date.parse(e.startedAt)) / 60_000);

export function TrackerPage() {
  const user = useAuth().user!;
  const tz = user.timezone;
  const catalog = useCatalog();
  const [weeks, setWeeks] = useState(1);

  const today = localDate(new Date(), tz);
  const thisWeek = startOfWeek(today, user.weekStart);
  const from = zonedTime(addDays(thisWeek, -7 * (weeks - 1)), '00:00', tz).toISOString();
  const to = zonedTime(addDays(thisWeek, 7), '00:00', tz).toISOString();
  const entries = useData<TimeEntry[]>(`/time-entries?from=${from}&to=${to}`);
  const timer = useData<TimerState>('/timer');

  const action = useAction();
  const [warning, setWarning] = useState<string | null>(null);
  const [deleted, setDeleted] = useState<TimeEntry | null>(null);

  const reload = () => {
    entries.reload();
    timer.reload();
  };
  useLive(reload); // another tab or device changed something

  const describe = (e: TimeEntry) =>
    `"${e.description || 'no description'}" (${localTime(new Date(e.startedAt), tz)}–${
      e.endedAt ? localTime(new Date(e.endedAt), tz) : 'now'
    })`;

  /** Saves, then warns about overlaps (allowed, but usually a mistake) and reloads. */
  const save = (change: () => Promise<SavedEntry>) =>
    action.run(async () => {
      const entry = await change();
      setWarning(
        entry.overlaps.length
          ? `This entry overlaps ${entry.overlaps.map(describe).join(', ')}.`
          : null,
      );
      reload();
    });

  async function remove(entry: TimeEntry) {
    const ok = await action.run(() => api.del(`/time-entries/${entry.id}`));
    if (ok) {
      setDeleted(entry);
      reload();
    }
  }

  function undo(entry: TimeEntry) {
    setDeleted(null);
    // Undo re-creates the entry with the same data (it gets a new id).
    save(() =>
      api.post<SavedEntry>('/time-entries', {
        description: entry.description,
        projectId: entry.projectId,
        taskId: entry.taskId,
        tagIds: entry.tagIds,
        billable: entry.billable,
        startedAt: entry.startedAt,
        endedAt: entry.endedAt,
      }),
    );
  }

  // Finished entries, grouped by the day they started on (in YOUR time zone), newest first.
  const days = new Map<string, TimeEntry[]>();
  for (const entry of entries.data?.filter((e) => e.endedAt) ?? []) {
    const day = localDate(new Date(entry.startedAt), tz);
    days.set(day, [...(days.get(day) ?? []), entry]);
  }
  const weekTotal = (entries.data ?? [])
    .filter((e) => e.startedAt >= zonedTime(thisWeek, '00:00', tz).toISOString())
    .reduce((sum, e) => sum + minutesOf(e), 0);

  return (
    <>
      <TrackerBar user={user} timer={timer.data} catalog={catalog} save={save} />
      {warning && (
        <p className="warning" role="status">
          ⚠ {warning}
        </p>
      )}
      {(action.error ?? entries.error) && (
        <p className="error" role="alert">
          {action.error ?? entries.error}
        </p>
      )}

      <div className="row">
        <h2>This week</h2>
        <span className="spacer" />
        <span>
          Week total: <strong>{formatDuration(weekTotal)}</strong>
        </span>
      </div>

      {[...days].map(([day, list]) => (
        <section key={day} className="card day">
          <div className="day-header">
            <span>{dayLabel(day, today)}</span>
            <span>
              Total: <strong>{formatDuration(list.reduce((s, e) => s + minutesOf(e), 0))}</strong>
            </span>
          </div>
          <ul className="list">
            {list.map((entry) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                catalog={catalog}
                timeZone={tz}
                save={save}
                onContinue={() =>
                  save(() =>
                    api.post<SavedEntry>('/timer/start', {
                      description: entry.description,
                      projectId: entry.projectId,
                      taskId: entry.taskId,
                      tagIds: entry.tagIds,
                      billable: entry.billable,
                    }),
                  )
                }
                onDelete={() => remove(entry)}
              />
            ))}
          </ul>
        </section>
      ))}
      <Placeholder
        items={entries.data ? [...days.keys()] : undefined}
        empty="No time tracked yet. Type what you're working on and press Start."
      />
      {weeks < MAX_WEEKS && (
        <p className="center-text">
          <button onClick={() => setWeeks(weeks + 1)}>Show the week before</button>
        </p>
      )}

      {deleted && (
        <Toast key={deleted.id} onDone={() => setDeleted(null)}>
          Entry deleted. <button onClick={() => undo(deleted)}>Undo</button>
        </Toast>
      )}
    </>
  );
}

function dayLabel(day: string, today: string) {
  if (day === today) return 'Today';
  if (day === addDays(today, -1)) return 'Yesterday';
  // Noon UTC on that date, shown in UTC: the date can't shift whatever the browser's zone is.
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

/** One finished entry. Every field saves as soon as you change it (on blur for text). */
function EntryRow(props: {
  entry: TimeEntry;
  catalog: Catalog;
  timeZone: string;
  save: (change: () => Promise<SavedEntry>) => Promise<boolean>;
  onContinue: () => void;
  onDelete: () => void;
}) {
  const { entry, timeZone: tz } = props;
  const startedAt = new Date(entry.startedAt);
  const endedAt = new Date(entry.endedAt!);
  const day = localDate(startedAt, tz);
  const start = localTime(startedAt, tz);
  const end = localTime(endedAt, tz);
  // An entry past midnight shows "+1" on its end time, like Clockify.
  const extraDays = (Date.parse(localDate(endedAt, tz)) - Date.parse(day)) / 86_400_000;

  const patch = (body: object) =>
    props.save(() => api.patch<SavedEntry>(`/time-entries/${entry.id}`, body));
  // shortcut: editing the times keeps an entry under 24 h (end ≤ start means the next day).
  const times = (newStart: string, newEnd: string) => ({
    startedAt: zonedTime(day, newStart, tz).toISOString(),
    endedAt: zonedTime(newEnd <= newStart ? addDays(day, 1) : day, newEnd, tz).toISOString(),
  });

  return (
    <li className="entry">
      <input
        key={entry.description} // a new value from the server resets the field
        className="description"
        defaultValue={entry.description}
        placeholder="Add description"
        aria-label="Description"
        onBlur={(e) => {
          if (e.target.value !== entry.description) patch({ description: e.target.value });
        }}
      />
      <ProjectPicker
        catalog={props.catalog}
        projectId={entry.projectId}
        taskId={entry.taskId}
        onChange={(projectId, taskId) => patch({ projectId, taskId })}
      />
      <TagPicker
        tags={props.catalog.tags}
        value={entry.tagIds}
        onChange={(tagIds) => patch({ tagIds })}
      />
      <BillableToggle value={entry.billable} onChange={(billable) => patch({ billable })} />
      <span className="times">
        <input
          key={`s${start}`}
          type="time"
          aria-label="Start"
          defaultValue={start}
          onBlur={(e) =>
            e.target.value && e.target.value !== start && patch(times(e.target.value, end))
          }
        />
        –
        <input
          key={`e${end}`}
          type="time"
          aria-label="End"
          defaultValue={end}
          onBlur={(e) =>
            e.target.value && e.target.value !== end && patch(times(start, e.target.value))
          }
        />
        {extraDays > 0 && <sup>+{extraDays}</sup>}
      </span>
      <strong className="duration">{formatDuration(minutesOf(entry))}</strong>
      <button className="icon" title="Continue" aria-label="Continue" onClick={props.onContinue}>
        ▶
      </button>
      <button className="icon" title="Delete" aria-label="Delete" onClick={props.onDelete}>
        🗑
      </button>
    </li>
  );
}

/** A message at the bottom of the screen that goes away by itself after 6 seconds. */
function Toast(props: { onDone: () => void; children: ReactNode }) {
  // Runs once per toast: the page gives each toast its own key, so a new one starts a new timer.
  useEffect(() => {
    const id = setTimeout(props.onDone, 6000);
    return () => clearTimeout(id);
  }, []);
  return (
    <div className="toast" role="status">
      {props.children}
    </div>
  );
}
