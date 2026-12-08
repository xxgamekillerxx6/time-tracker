import {
  addDays,
  formatClock,
  localDate,
  zonedTime,
  type SavedEntry,
  type TimerState,
  type User,
} from '@tt/shared';
import { useEffect, useState } from 'react';
import { api } from '../api.ts';
import { BillableToggle, ProjectPicker, TagPicker, type Catalog } from '../pickers.tsx';

interface Draft {
  description: string;
  projectId: string | null;
  taskId: string | null;
  tagIds: string[];
  /** undefined = the project's default */
  billable?: boolean;
}

const EMPTY: Draft = { description: '', projectId: null, taskId: null, tagIds: [] };

/** Ticks once a second while `active`, so the running time on screen moves. */
function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

/**
 * The bar at the top of the Time tracker. With a timer running it shows (and edits) that entry;
 * otherwise it holds a draft for the next one. "Manual" mode adds a finished entry instead.
 */
export function TrackerBar(props: {
  user: User;
  timer: TimerState | null;
  catalog: Catalog;
  /** Runs a change that returns the saved entry (the page shows overlaps and reloads). */
  save: (change: () => Promise<SavedEntry>) => Promise<boolean>;
}) {
  const { user, timer, catalog, save } = props;
  const running = timer?.entry ?? null;
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [manual, setManual] = useState(false);
  const now = useNow(running !== null);

  // The server's clock is the truth: correct ours by the difference when the timer was loaded.
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    if (timer) setOffset(Date.parse(timer.serverNow) - Date.now());
  }, [timer]);

  // While running, every change is saved to the running entry at once; otherwise it edits the draft.
  const fields: Draft = running ?? draft;
  const change = (patch: Partial<Draft>) =>
    running
      ? save(() => api.patch<SavedEntry>(`/time-entries/${running.id}`, patch))
      : setDraft({ ...draft, ...patch });
  const projectBillable = catalog.projects.find((p) => p.id === fields.projectId)?.billable;
  const billable = fields.billable ?? projectBillable ?? false;

  function start() {
    save(() => api.post<SavedEntry>('/timer/start', draft)).then((ok) => ok && setDraft(EMPTY));
  }

  return (
    <form
      className="tracker card"
      onSubmit={(event) => {
        event.preventDefault();
        if (manual) {
          const form = new FormData(event.currentTarget);
          const date = String(form.get('date'));
          const startTime = String(form.get('start'));
          const endTime = String(form.get('end'));
          // An end before the start means the next day, like 22:00–01:00.
          const endDate = endTime <= startTime ? addDays(date, 1) : date;
          save(() =>
            api.post<SavedEntry>('/time-entries', {
              ...draft,
              startedAt: zonedTime(date, startTime, user.timezone).toISOString(),
              endedAt: zonedTime(endDate, endTime, user.timezone).toISOString(),
            }),
          ).then((ok) => ok && setDraft(EMPTY));
        } else if (!running) {
          start();
        }
      }}
    >
      {running ? (
        <input
          key={running.id + running.description} // a new value from the server resets the field
          className="description"
          defaultValue={running.description}
          placeholder="What are you working on?"
          aria-label="Description"
          onBlur={(e) => {
            if (e.target.value !== running.description) change({ description: e.target.value });
          }}
        />
      ) : (
        <input
          className="description"
          value={draft.description}
          placeholder="What are you working on?"
          aria-label="Description"
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
        />
      )}
      <ProjectPicker
        catalog={catalog}
        projectId={fields.projectId}
        taskId={fields.taskId}
        onChange={(projectId, taskId) => change({ projectId, taskId })}
      />
      <TagPicker
        tags={catalog.tags}
        value={fields.tagIds}
        onChange={(tagIds) => change({ tagIds })}
      />
      <BillableToggle value={billable} onChange={(value) => change({ billable: value })} />

      {manual && !running ? (
        <>
          <input
            name="date"
            type="date"
            aria-label="Date"
            defaultValue={localDate(new Date(), user.timezone)}
            required
          />
          <input name="start" type="time" aria-label="Start" required />
          <input name="end" type="time" aria-label="End" required />
          <button className="primary">Add</button>
        </>
      ) : running ? (
        <>
          <strong className="clock">
            {formatClock((now + offset - Date.parse(running.startedAt)) / 1000)}
          </strong>
          <button
            type="button"
            className="primary stop"
            onClick={() => save(() => api.post<SavedEntry>('/timer/stop'))}
          >
            Stop
          </button>
        </>
      ) : (
        <>
          <strong className="clock">0:00:00</strong>
          <button className="primary">Start</button>
        </>
      )}
      {!running && (
        <button
          type="button"
          className="icon"
          title={manual ? 'Switch to timer' : 'Add time manually'}
          aria-label={manual ? 'Switch to timer' : 'Add time manually'}
          onClick={() => setManual(!manual)}
        >
          {manual ? '⏱' : '☰'}
        </button>
      )}
    </form>
  );
}
