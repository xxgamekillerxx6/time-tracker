import { useEffect, useState } from 'react';

interface Ready {
  status: 'ok' | 'degraded';
  checks: Record<string, 'ok' | 'down'>;
}

export function App() {
  const [ready, setReady] = useState<Ready | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Relative URL: the browser calls the same origin (Caddy), which routes /api/* to the API.
    fetch('/api/ready')
      .then((res) => res.json() as Promise<Ready>)
      .then(setReady)
      .catch((err: unknown) => setError(String(err)));
  }, []);

  return (
    <main style={{ fontFamily: 'system-ui', padding: '2rem' }}>
      <h1>Time Tracker</h1>
      {error && <p>API unreachable: {error}</p>}
      {!ready && !error && <p>Checking the stack…</p>}
      {ready && (
        <ul>
          {Object.entries(ready.checks).map(([name, state]) => (
            <li key={name}>
              {state === 'ok' ? '✅' : '❌'} {name}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
