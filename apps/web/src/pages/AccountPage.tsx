import { changePasswordInput } from '@tt/shared';
import { useState } from 'react';
import { api } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { useAction } from '../hooks.ts';

export function AccountPage() {
  const { user } = useAuth();
  const action = useAction();
  const [saved, setSaved] = useState(false);

  return (
    <>
      <h1>Your account</h1>
      <p>
        {user?.name} · {user?.email} · {user?.role}
      </p>
      <h2>Change password</h2>
      <form
        className="card stack"
        onSubmit={(event) => {
          event.preventDefault();
          const formElement = event.currentTarget;
          const form = new FormData(formElement);
          setSaved(false);
          action
            .run(async () => {
              const input = changePasswordInput.parse({
                currentPassword: form.get('currentPassword'),
                newPassword: form.get('newPassword'),
              });
              await api.post('/auth/password', input);
              formElement.reset();
            })
            .then(setSaved);
        }}
      >
        <label>
          Current password
          <input name="currentPassword" type="password" autoComplete="current-password" required />
        </label>
        <label>
          New password (10+ characters)
          <input name="newPassword" type="password" autoComplete="new-password" required />
        </label>
        {action.error && (
          <p className="error" role="alert">
            {action.error}
          </p>
        )}
        {saved && <p role="status">Saved. Your other devices were logged out.</p>}
        <button disabled={action.busy}>Change password</button>
      </form>
    </>
  );
}
