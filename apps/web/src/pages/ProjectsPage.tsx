import { createProjectInput, type Client, type Project } from '@tt/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { Dialog, Placeholder, Toolbar, useFilter } from '../components.tsx';
import { useAction, useData } from '../hooks.ts';

export function ProjectsPage() {
  const isAdmin = useAuth().user?.role === 'admin';
  const projects = useData<Project[]>('/projects');
  const clients = useData<Client[]>('/clients');
  const filter = useFilter(projects.data);
  const [creating, setCreating] = useState(false);
  const clientName = (id: string | null) =>
    clients.data?.find((c) => c.id === id)?.name ?? '(internal)';

  return (
    <>
      <h1>Projects</h1>
      <Toolbar filter={filter}>
        {isAdmin && (
          <button className="primary" onClick={() => setCreating(true)}>
            Create project
          </button>
        )}
      </Toolbar>
      <Dialog open={creating} onClose={() => setCreating(false)} title="Create project">
        <CreateProjectForm
          clients={clients.data?.filter((c) => !c.archived) ?? []}
          onDone={() => {
            setCreating(false);
            projects.reload();
          }}
        />
      </Dialog>
      {projects.error && <p className="error">{projects.error}</p>}

      <table>
        <thead>
          <tr>
            <th>Project</th>
            <th>Client</th>
            <th>Access</th>
          </tr>
        </thead>
        <tbody>
          {filter.visible?.map((project) => (
            <tr key={project.id} className={project.archived ? 'muted' : undefined}>
              <td>
                <span className="dot" style={{ background: project.color }} />
                <Link to={`/projects/${project.id}`}>{project.name}</Link>
              </td>
              <td>{clientName(project.clientId)}</td>
              <td>{project.isPublic ? 'Public' : 'Private'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Placeholder items={filter.visible} empty="No projects here." />
    </>
  );
}

function CreateProjectForm(props: { clients: Client[]; onDone: () => void }) {
  const create = useAction();
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        create
          .run(async () => {
            const input = createProjectInput.parse({
              name: form.get('name'),
              clientId: form.get('clientId') || null,
              color: form.get('color'),
              isPublic: form.get('isPublic') === 'on',
            });
            await api.post('/projects', input);
          })
          .then((ok) => ok && props.onDone());
      }}
    >
      <label>
        Name
        <input name="name" required autoFocus />
      </label>
      <label>
        Client
        <select name="clientId">
          <option value="">No client (internal)</option>
          {props.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label className="inline">
        <input name="color" type="color" defaultValue="#1e88e5" /> Color
      </label>
      <label className="inline">
        <input name="isPublic" type="checkbox" defaultChecked /> Public: everyone can track time on
        it
      </label>
      {create.error && (
        <p className="error" role="alert">
          {create.error}
        </p>
      )}
      <div className="actions">
        <button className="primary" disabled={create.busy}>
          Create
        </button>
      </div>
    </form>
  );
}
