import type { Client, Project, Tag, Task } from '@tt/shared';
import { useData } from './hooks.ts';

/** Everything the time entry pickers choose from, loaded once per page. */
export function useCatalog() {
  const projects = useData<Project[]>('/projects');
  const tasks = useData<Task[]>('/tasks');
  const clients = useData<Client[]>('/clients');
  const tags = useData<Tag[]>('/tags');
  return {
    projects: projects.data ?? [],
    tasks: tasks.data ?? [],
    clients: clients.data ?? [],
    tags: tags.data ?? [],
  };
}

export type Catalog = ReturnType<typeof useCatalog>;

/**
 * Project and task in ONE native <select>, grouped by client like Clockify's picker.
 * The value is "" (no project), "projectId" or "projectId/taskId".
 */
export function ProjectPicker(props: {
  catalog: Catalog;
  projectId: string | null;
  taskId: string | null;
  onChange: (projectId: string | null, taskId: string | null) => void;
  /** The timesheet needs a project, so it hides "No project". */
  required?: boolean;
}) {
  const { projects, tasks, clients } = props.catalog;
  // New picks must be active, but an old entry still shows its archived project and task.
  const usable = projects.filter((p) => !p.archived || p.id === props.projectId);
  const groups = new Map<string, Project[]>();
  for (const project of usable) {
    const client = clients.find((c) => c.id === project.clientId)?.name ?? 'No client';
    groups.set(client, [...(groups.get(client) ?? []), project]);
  }
  const value = props.taskId ? `${props.projectId}/${props.taskId}` : (props.projectId ?? '');

  return (
    <select
      aria-label="Project"
      className="project-picker"
      value={value}
      onChange={(e) => {
        const [projectId, taskId] = e.target.value.split('/');
        props.onChange(projectId || null, taskId ?? null);
      }}
    >
      {props.required ? (
        <option value="" disabled>
          Select a project…
        </option>
      ) : (
        <option value="">No project</option>
      )}
      {[...groups].map(([client, list]) => (
        <optgroup key={client} label={client}>
          {list.map((project) => [
            <option key={project.id} value={project.id}>
              {project.name}
            </option>,
            ...tasks
              .filter((t) => t.projectId === project.id && (!t.archived || t.id === props.taskId))
              .map((task) => (
                <option key={task.id} value={`${project.id}/${task.id}`}>
                  {project.name} › {task.name}
                </option>
              )),
          ])}
        </optgroup>
      ))}
    </select>
  );
}

/** A dropdown of tag checkboxes. <details> opens and closes by itself, no state needed. */
export function TagPicker(props: {
  tags: Tag[];
  value: string[];
  onChange: (tagIds: string[]) => void;
}) {
  const usable = props.tags.filter((t) => !t.archived || props.value.includes(t.id));
  const chosen = usable.filter((t) => props.value.includes(t.id)).map((t) => t.name);

  return (
    <details className="picker">
      <summary aria-label="Tags">{chosen.length ? chosen.join(', ') : '🏷 Tags'}</summary>
      <div className="picker-menu">
        {usable.map((tag) => (
          <label key={tag.id} className="inline">
            <input
              type="checkbox"
              checked={props.value.includes(tag.id)}
              onChange={(e) =>
                props.onChange(
                  e.target.checked
                    ? [...props.value, tag.id]
                    : props.value.filter((id) => id !== tag.id),
                )
              }
            />
            {tag.name}
          </label>
        ))}
        {usable.length === 0 && <p className="muted">No tags yet.</p>}
      </div>
    </details>
  );
}

/** The "$" button: pressed = billable. */
export function BillableToggle(props: { value: boolean; onChange: (billable: boolean) => void }) {
  return (
    <button
      type="button"
      className={props.value ? 'billable on' : 'billable'}
      aria-pressed={props.value}
      aria-label="Billable"
      title={props.value ? 'Billable' : 'Not billable'}
      onClick={() => props.onChange(!props.value)}
    >
      $
    </button>
  );
}
