import { useAuth } from '../auth.tsx';
import { useData } from '../hooks.ts';

interface Ready {
  status: 'ok' | 'degraded';
  checks: Record<string, 'ok' | 'down'>;
}

export function HomePage() {
  const { user } = useAuth();
  const ready = useData<Ready>('/ready');

  return (
    <>
      <h1>Hi, {user?.name}</h1>
      <p>The timer and your timesheet arrive in Phase 3.</p>
      <h2>System status</h2>
      {ready.error && <p className="error">{ready.error}</p>}
      {ready.data && (
        <ul>
          {Object.entries(ready.data.checks).map(([name, state]) => (
            <li key={name}>
              {state === 'ok' ? '✅' : '❌'} {name}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
