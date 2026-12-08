import { createUserInput, roles, type Role, type User } from '@tt/shared';
import { api } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { useAction, useData } from '../hooks.ts';

export function UsersPage() {
  const me = useAuth().user;
  const users = useData<User[]>('/users');
  const action = useAction();
  if (me?.role !== 'admin') return <p>Only admins can manage users.</p>;

  const update = (id: string, change: Partial<User> & { password?: string }) =>
    action.run(async () => {
      await api.patch(`/users/${id}`, change);
      users.reload();
    });

  return (
    <>
      <h1>Users</h1>
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          const formElement = event.currentTarget;
          const form = new FormData(formElement);
          action.run(async () => {
            const input = createUserInput.parse({
              email: form.get('email'),
              name: form.get('name'),
              password: form.get('password'),
              role: form.get('role'),
            });
            await api.post('/users', input);
            formElement.reset();
            users.reload();
          });
        }}
      >
        <input name="name" placeholder="Full name" aria-label="Full name" required />
        <input name="email" type="email" placeholder="Email" aria-label="Email" required />
        <input
          name="password"
          type="password"
          placeholder="Initial password (10+ chars)"
          aria-label="Initial password"
          autoComplete="new-password"
          required
        />
        <select name="role" aria-label="Role">
          {roles.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <button disabled={action.busy}>Add user</button>
      </form>
      {(action.error ?? users.error) && <p className="error">{action.error ?? users.error}</p>}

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
          {users.data?.map((user) => (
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
    </>
  );
}
