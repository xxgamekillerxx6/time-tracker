import { groupInput, type Group, type User } from '@tt/shared';
import { api } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { useAction, useData } from '../hooks.ts';

export function GroupsPage() {
  const isAdmin = useAuth().user?.role === 'admin';
  const groups = useData<Group[]>('/groups');
  const users = useData<User[]>('/users');
  const action = useAction();
  if (!isAdmin) return <p>Only admins can manage groups.</p>;

  const userName = (id: string) => users.data?.find((u) => u.id === id)?.name ?? '…';
  const change = (fn: () => Promise<unknown>) =>
    action.run(async () => {
      await fn();
      groups.reload();
    });

  return (
    <>
      <h1>Groups</h1>
      <p className="muted">
        A group's managers are its team leaders: they approve and can edit their members' time.
      </p>
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          const formElement = event.currentTarget;
          const name = new FormData(formElement).get('name');
          change(async () => {
            await api.post('/groups', groupInput.parse({ name }));
            formElement.reset();
          });
        }}
      >
        <input name="name" placeholder="Group name" aria-label="Group name" required />
        <button disabled={action.busy}>Add group</button>
      </form>
      {(action.error ?? groups.error) && <p className="error">{action.error ?? groups.error}</p>}

      {groups.data?.map((group) => {
        const outsiders = users.data?.filter(
          (u) => u.active && !group.members.some((m) => m.userId === u.id),
        );
        return (
          <section key={group.id} className="card">
            <h2>{group.name}</h2>
            <ul className="list">
              {group.members.map((m) => (
                <li key={m.userId}>
                  {userName(m.userId)}
                  <label className="inline">
                    <input
                      type="checkbox"
                      checked={m.isManager}
                      onChange={() =>
                        change(() =>
                          api.put(`/groups/${group.id}/members/${m.userId}`, {
                            isManager: !m.isManager,
                          }),
                        )
                      }
                    />
                    Team leader
                  </label>
                  <button
                    onClick={() => change(() => api.del(`/groups/${group.id}/members/${m.userId}`))}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
            <form
              className="row"
              onSubmit={(event) => {
                event.preventDefault();
                const userId = new FormData(event.currentTarget).get('userId');
                if (userId) change(() => api.put(`/groups/${group.id}/members/${userId}`, {}));
              }}
            >
              <select name="userId" aria-label={`Person to add to ${group.name}`}>
                {outsiders?.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              <button disabled={!outsiders?.length}>Add member</button>
              <button type="button" onClick={() => change(() => api.del(`/groups/${group.id}`))}>
                Delete group
              </button>
            </form>
          </section>
        );
      })}
    </>
  );
}
