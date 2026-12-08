import {
  createTaskInput,
  type Project,
  type ProjectMember,
  type Task,
  type User,
} from '@tt/shared';
import { Link, useParams } from 'react-router';
import { api } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { useAction, useData } from '../hooks.ts';
import { NotFoundPage } from './NotFoundPage.tsx';

export function ProjectPage() {
  const { id } = useParams();
  const isAdmin = useAuth().user?.role === 'admin';
  const projects = useData<Project[]>('/projects');
  const tasks = useData<Task[]>(`/projects/${id}/tasks`);
  const members = useData<ProjectMember[]>(`/projects/${id}/members`);
  const users = useData<User[]>('/users');
  const action = useAction();

  const project = projects.data?.find((p) => p.id === id);
  if (projects.data && !project) return <NotFoundPage />;
  if (!project) return <p>Loading…</p>;

  const userName = (userId: string) => users.data?.find((u) => u.id === userId)?.name ?? '…';
  const nonMembers = users.data?.filter(
    (u) => u.active && !members.data?.some((m) => m.userId === u.id),
  );

  const change = (fn: () => Promise<unknown>, reload: () => void) =>
    action.run(async () => {
      await fn();
      reload();
    });

  return (
    <>
      <p>
        <Link to="/projects">← Projects</Link>
      </p>
      <h1>
        <span className="dot" style={{ background: project.color }} /> {project.name}
      </h1>
      {action.error && <p className="error">{action.error}</p>}

      {project.canManage && (
        <div className="row">
          <label className="inline">
            <input
              type="checkbox"
              checked={project.isPublic}
              onChange={() =>
                change(
                  () => api.patch(`/projects/${id}`, { isPublic: !project.isPublic }),
                  projects.reload,
                )
              }
            />
            Public (everyone can track time on it)
          </label>
          <label className="inline">
            <input
              type="checkbox"
              checked={project.billable}
              onChange={() =>
                change(
                  () => api.patch(`/projects/${id}`, { billable: !project.billable }),
                  projects.reload,
                )
              }
            />
            Billable by default
          </label>
          <button
            onClick={() =>
              change(
                () => api.patch(`/projects/${id}`, { archived: !project.archived }),
                projects.reload,
              )
            }
          >
            {project.archived ? 'Unarchive project' : 'Archive project'}
          </button>
        </div>
      )}

      <h2>Tasks</h2>
      {project.canManage && (
        <form
          className="row"
          onSubmit={(event) => {
            event.preventDefault();
            const formElement = event.currentTarget;
            const name = new FormData(formElement).get('name');
            change(async () => {
              await api.post(`/projects/${id}/tasks`, createTaskInput.parse({ name }));
              formElement.reset();
            }, tasks.reload);
          }}
        >
          <input name="name" placeholder="Task name" aria-label="Task name" required />
          <button disabled={action.busy}>Add task</button>
        </form>
      )}
      <ul className="list">
        {tasks.data?.map((task) => (
          <li key={task.id} className={task.archived ? 'muted' : undefined}>
            <label className="inline">
              <input
                type="checkbox"
                checked={task.done}
                disabled={!project.canManage}
                onChange={() =>
                  change(() => api.patch(`/tasks/${task.id}`, { done: !task.done }), tasks.reload)
                }
              />
              {task.name}
            </label>
          </li>
        ))}
        {tasks.data?.length === 0 && <li className="muted">No tasks yet.</li>}
      </ul>

      <h2>Members</h2>
      {project.isPublic && <p className="muted">Public project: everyone can track time on it.</p>}
      {project.canManage && (
        <form
          className="row"
          onSubmit={(event) => {
            event.preventDefault();
            const userId = new FormData(event.currentTarget).get('userId');
            if (userId)
              change(() => api.put(`/projects/${id}/members/${userId}`, {}), members.reload);
          }}
        >
          <select name="userId" aria-label="Person to add">
            {nonMembers?.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
          <button disabled={action.busy || !nonMembers?.length}>Add member</button>
        </form>
      )}
      <ul className="list">
        {members.data?.map((member) => (
          <li key={member.userId}>
            {userName(member.userId)}
            {isAdmin ? (
              <label className="inline">
                <input
                  type="checkbox"
                  checked={member.isManager}
                  onChange={() =>
                    change(
                      () =>
                        api.put(`/projects/${id}/members/${member.userId}`, {
                          isManager: !member.isManager,
                        }),
                      members.reload,
                    )
                  }
                />
                Project manager
              </label>
            ) : (
              member.isManager && <strong> (manager)</strong>
            )}
            {project.canManage && (isAdmin || !member.isManager) && (
              <button
                onClick={() =>
                  change(() => api.del(`/projects/${id}/members/${member.userId}`), members.reload)
                }
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
