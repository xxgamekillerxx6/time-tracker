import { useEffect, useState } from 'react';
import { api, ApiError, errorMessage } from './api.ts';
import { useAuth } from './auth.tsx';

/** Loads `path` from the API. Call reload() after changing something to fetch it again. */
export function useData<T>(path: string) {
  const { setUser } = useAuth();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false; // ignore answers that arrive after the page moved on
    api
      .get<T>(path)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        // Session expired: forget the user, and the layout sends them to the login page.
        if (err instanceof ApiError && err.status === 401) setUser(null);
        setError(errorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [path, version, setUser]);

  return { data, error, reload: () => setVersion((v) => v + 1) };
}

/** Runs a change (create, update, delete) and tracks whether it's busy or failed. */
export function useAction() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(change: () => Promise<unknown>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await change();
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { run, error, busy };
}
