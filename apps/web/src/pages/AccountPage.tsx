import { changePasswordInput, preferencesInput, type User } from '@tt/shared';
import { useState } from 'react';
import { api } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { useAction } from '../hooks.ts';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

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
      <h2>Preferences</h2>
      <PreferencesForm />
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

/** Your time zone and first day of the week decide what "today" and "this week" mean. */
function PreferencesForm() {
  const { user, setUser } = useAuth();
  const action = useAction();
  const [saved, setSaved] = useState(false);
  // Every zone the browser knows. Some browsers leave "UTC" out, so keep the current one.
  const zones = Intl.supportedValuesOf('timeZone');
  if (user && !zones.includes(user.timezone)) zones.unshift(user.timezone);

  return (
    <form
      className="card stack"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setSaved(false);
        action
          .run(async () => {
            const input = preferencesInput.parse({
              timezone: form.get('timezone'),
              weekStart: Number(form.get('weekStart')),
            });
            setUser(await api.patch<User>('/auth/me', input));
          })
          .then(setSaved);
      }}
    >
      <label>
        Time zone
        <select name="timezone" defaultValue={user?.timezone}>
          {zones.map((zone) => (
            <option key={zone}>{zone}</option>
          ))}
        </select>
      </label>
      <label>
        Week starts on
        <select name="weekStart" defaultValue={user?.weekStart}>
          {WEEKDAYS.map((day, i) => (
            <option key={day} value={i + 1}>
              {day}
            </option>
          ))}
        </select>
      </label>
      {action.error && (
        <p className="error" role="alert">
          {action.error}
        </p>
      )}
      {saved && <p role="status">Saved.</p>}
      <button disabled={action.busy}>Save preferences</button>
    </form>
  );
}
