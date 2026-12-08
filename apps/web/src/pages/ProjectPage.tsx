import {
  createTaskInput,
  type Project,
  type ProjectMember,
  type Task,
  type User,
} from '@tt/shared';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { Placeholder, Tabs } from '../components.tsx';
import { useAction, useData } from '../hooks.ts';
import { NotFoundPage } from './NotFoundPage.tsx';

type Tab = 'Tasks' | 'Members' | 'Settings';

export function ProjectPage() {
  const { id } = useParams();
  const isAdmin = useAuth().user?.role === 'admin';
  const projects = useData<Project[]>('/projects');
  const tasks = useData<Task[]>(`/projects/${id}/tasks`);
  const members = useData<ProjectMember[]>(`/projects/${id}/members`);
  const users = useData<User[]>('/users');
  const action = useAction();
  const [tab, setTab] = useState<Tab>('Tasks');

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
        {project.archived && <span className="muted"> (archived)</span>}
      </h1>
      <Tabs
        tabs={project.canManage ? ['Tasks', 'Members', 'Settings'] : ['Tasks', 'Members']}
        active={tab}
        onChange={setTab}
      />
      {action.error && <p className="error">{action.error}</p>}

      {tab === 'Tasks' && (
        <>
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
              <button className="primary" disabled={action.busy}>
                Add task
              </button>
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
                      change(
                        () => api.patch(`/tasks/${task.id}`, { done: !task.done }),
                        tasks.reload,
                      )
                    }
                  />
                  {task.name}
                </label>
              </li>
            ))}
          </ul>
          <Placeholder items={tasks.data ?? undefined} empty="No tasks yet." />
        </>
      )}

      {tab === 'Members' && (
        <>
          {project.isPublic && (
            <p className="muted">Public project: everyone can track time on it.</p>
          )}
          {project.canManage && (
            <form
              className="row"
              onSubmit={(event) => {
                event.preventDefault();
                const userId = new FormData(event.currentTarget).get('userId');
                if (userId) {
                  change(() => api.put(`/projects/${id}/members/${userId}`, {}), members.reload);
                }
              }}
            >
              <select name="userId" aria-label="Person to add">
                {nonMembers?.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              <button className="primary" disabled={action.busy || !nonMembers?.length}>
                Add member
              </button>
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
                <span className="spacer" />
                {project.canManage && (isAdmin || !member.isManager) && (
                  <button
                    className="danger"
                    onClick={() =>
                      confirm(`Remove ${userName(member.userId)} from ${project.name}?`) &&
                      change(
                        () => api.del(`/projects/${id}/members/${member.userId}`),
                        members.reload,
                      )
                    }
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
          <Placeholder items={members.data ?? undefined} empty="No members yet." />
        </>
      )}

      {tab === 'Settings' && (
        <div className="card stack">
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
          <div>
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
        </div>
      )}
    </>
  );
}
