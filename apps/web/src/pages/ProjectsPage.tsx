import { createProjectInput, type Client, type Project } from '@tt/shared';
import { Link } from 'react-router';
import { api } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { useAction, useData } from '../hooks.ts';

export function ProjectsPage() {
  const isAdmin = useAuth().user?.role === 'admin';
  const projects = useData<Project[]>('/projects');
  const clients = useData<Client[]>('/clients');
  const action = useAction();
  const clientName = (id: string | null) =>
    clients.data?.find((c) => c.id === id)?.name ?? '(internal)';

  return (
    <>
      <h1>Projects</h1>
      {isAdmin && (
        <form
          className="row"
          onSubmit={(event) => {
            event.preventDefault();
            const formElement = event.currentTarget;
            const form = new FormData(formElement);
            action.run(async () => {
              const input = createProjectInput.parse({
                name: form.get('name'),
                clientId: form.get('clientId') || null,
                color: form.get('color'),
                isPublic: form.get('isPublic') === 'on',
              });
              await api.post('/projects', input);
              formElement.reset();
              projects.reload();
            });
          }}
        >
          <input name="name" placeholder="Project name" aria-label="Project name" required />
          <select name="clientId" aria-label="Client">
            <option value="">No client (internal)</option>
            {clients.data
              ?.filter((c) => !c.archived)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
          <input name="color" type="color" defaultValue="#3b82f6" aria-label="Color" />
          <label className="inline">
            <input name="isPublic" type="checkbox" defaultChecked /> Public
          </label>
          <button disabled={action.busy}>Add project</button>
        </form>
      )}
      {(action.error ?? projects.error) && (
        <p className="error">{action.error ?? projects.error}</p>
      )}

      <table>
        <thead>
          <tr>
            <th>Project</th>
            <th>Client</th>
            <th>Visibility</th>
          </tr>
        </thead>
        <tbody>
          {projects.data?.map((project) => (
            <tr key={project.id} className={project.archived ? 'muted' : undefined}>
              <td>
                <span className="dot" style={{ background: project.color }} />
                <Link to={`/projects/${project.id}`}>{project.name}</Link>
                {project.archived && ' (archived)'}
              </td>
              <td>{clientName(project.clientId)}</td>
              <td>{project.isPublic ? 'Public' : 'Private'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
