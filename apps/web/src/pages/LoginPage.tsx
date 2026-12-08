import { loginInput, type User } from '@tt/shared';
import { Navigate } from 'react-router';
import { api } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { useAction } from '../hooks.ts';

export function LoginPage() {
  const { user, setUser } = useAuth();
  const login = useAction();
  if (user) return <Navigate to="/" replace />;

  return (
    <form
      className="card login"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        login.run(async () => {
          const input = loginInput.parse({
            email: form.get('email'),
            password: form.get('password'),
          });
          setUser(await api.post<User>('/auth/login', input));
        });
      }}
    >
      <h1>Time Tracker</h1>
      <label>
        Email
        <input name="email" type="email" required autoComplete="username" />
      </label>
      <label>
        Password
        <input name="password" type="password" required autoComplete="current-password" />
      </label>
      {login.error && (
        <p className="error" role="alert">
          {login.error}
        </p>
      )}
      <button disabled={login.busy}>Log in</button>
    </form>
  );
}
