import { createUserInput, roles, type Role, type User } from '@tt/shared';
import { useState } from 'react';
import { api } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { Dialog, Placeholder, Toolbar, useFilter } from '../components.tsx';
import { useAction, useData } from '../hooks.ts';

/** Team → Members (admins only, checked by TeamPage and by the API). */
export function MembersTab() {
  const me = useAuth().user!;
  const users = useData<User[]>('/users');
  // "Archived" here means deactivated: people are never deleted, their time stays.
  const filter = useFilter(users.data, (user) => !user.active);
  const action = useAction();
  const [adding, setAdding] = useState(false);

  const update = (id: string, change: Partial<User> & { password?: string }) =>
    action.run(async () => {
      await api.patch(`/users/${id}`, change);
      users.reload();
    });

  return (
    <>
      <Toolbar filter={filter}>
        <button className="primary" onClick={() => setAdding(true)}>
          Add member
        </button>
      </Toolbar>
      <Dialog open={adding} onClose={() => setAdding(false)} title="Add member">
        <AddMemberForm
          onDone={() => {
            setAdding(false);
            users.reload();
          }}
        />
      </Dialog>
      {(action.error ?? users.error) && <p className="error">{action.error ?? users.error}</p>}

      {/* Five columns don't fit a phone: the table scrolls sideways inside this box, not the page. */}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Active</th>
              <th>Reset password</th>
            </tr>
          </thead>
          <tbody>
            {filter.visible?.map((user) => (
              <tr key={user.id} className={user.active ? undefined : 'muted'}>
                <td>{user.name}</td>
                <td>{user.email}</td>
                <td>
                  <select
                    aria-label={`Role of ${user.name}`}
                    value={user.role}
                    disabled={user.id === me.id}
                    onChange={(e) => update(user.id, { role: e.target.value as Role })}
                  >
                    {roles.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`${user.name} is active`}
                    checked={user.active}
                    disabled={user.id === me.id}
                    onChange={() => update(user.id, { active: !user.active })}
                  />
                </td>
                <td>
                  <form
                    className="row"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const formElement = event.currentTarget;
                      const password = String(new FormData(formElement).get('password'));
                      update(user.id, { password }).then((ok) => ok && formElement.reset());
                    }}
                  >
                    <input
                      name="password"
                      type="password"
                      aria-label={`New password for ${user.name}`}
                      autoComplete="new-password"
                      minLength={10}
                      required
                    />
                    <button>Set</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Placeholder items={filter.visible} empty="Nobody here." />
    </>
  );
}

function AddMemberForm(props: { onDone: () => void }) {
  const create = useAction();
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        create
          .run(async () => {
            const input = createUserInput.parse({
              email: form.get('email'),
              name: form.get('name'),
              password: form.get('password'),
              role: form.get('role'),
            });
            await api.post('/users', input);
          })
          .then((ok) => ok && props.onDone());
      }}
    >
      <label>
        Full name
        <input name="name" required autoFocus />
      </label>
      <label>
        Email
        <input name="email" type="email" required />
      </label>
      <label>
        Initial password (10+ characters)
        <input name="password" type="password" autoComplete="new-password" required />
      </label>
      <label>
        Role
        {/* "user" by default: making someone an admin should be a deliberate choice. */}
        <select name="role" defaultValue="user">
          {roles.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      {create.error && (
        <p className="error" role="alert">
          {create.error}
        </p>
      )}
      <div className="actions">
        <button className="primary" disabled={create.busy}>
          Add member
        </button>
      </div>
    </form>
  );
}
