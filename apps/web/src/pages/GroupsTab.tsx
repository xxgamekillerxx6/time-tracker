import { groupInput, type Group, type User } from '@tt/shared';
import { useState } from 'react';
import { api } from '../api.ts';
import { Dialog, Placeholder } from '../components.tsx';
import { useAction, useData } from '../hooks.ts';

/** Team → Groups (admins only). A group's managers are its team leaders. */
export function GroupsTab() {
  const groups = useData<Group[]>('/groups');
  const users = useData<User[]>('/users');
  const action = useAction();
  const [creating, setCreating] = useState(false);

  const userName = (id: string) => users.data?.find((u) => u.id === id)?.name ?? '…';
  const change = (fn: () => Promise<unknown>) =>
    action.run(async () => {
      await fn();
      groups.reload();
    });

  return (
    <>
      <div className="toolbar">
        <p className="muted">A group's team leaders approve and can edit their members' time.</p>
        <span className="spacer" />
        <button className="primary" onClick={() => setCreating(true)}>
          Create group
        </button>
      </div>
      <Dialog open={creating} onClose={() => setCreating(false)} title="Create group">
        <CreateGroupForm
          onDone={() => {
            setCreating(false);
            groups.reload();
          }}
        />
      </Dialog>
      {(action.error ?? groups.error) && <p className="error">{action.error ?? groups.error}</p>}

      {groups.data?.map((group) => {
        const outsiders = users.data?.filter(
          (u) => u.active && !group.members.some((m) => m.userId === u.id),
        );
        return (
          <section key={group.id} className="card">
            <div className="row">
              <h2>{group.name}</h2>
              <span className="spacer" />
              <button
                className="danger"
                onClick={() =>
                  confirm(`Delete the group "${group.name}"? Its members keep their accounts.`) &&
                  change(() => api.del(`/groups/${group.id}`))
                }
              >
                Delete group
              </button>
            </div>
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
                  <span className="spacer" />
                  <button
                    className="danger"
                    onClick={() =>
                      confirm(`Remove ${userName(m.userId)} from ${group.name}?`) &&
                      change(() => api.del(`/groups/${group.id}/members/${m.userId}`))
                    }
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
              <button disabled={!outsiders?.length}>Add to group</button>
            </form>
          </section>
        );
      })}
      <Placeholder items={groups.data ?? undefined} empty="No groups yet." />
    </>
  );
}

function CreateGroupForm(props: { onDone: () => void }) {
  const create = useAction();
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        const name = new FormData(event.currentTarget).get('name');
        create
          .run(() => api.post('/groups', groupInput.parse({ name })))
          .then((ok) => ok && props.onDone());
      }}
    >
      <label>
        Name
        <input name="name" required autoFocus />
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
