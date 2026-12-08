import type { User } from '@tt/shared';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { api } from './api.ts';

interface AuthState {
  user: User | null;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthState | null>(null);

/** Asks the API "who am I?" once at startup, then shares the answer with every page. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<User>('/auth/me')
      .then(setUser)
      .catch(() => setUser(null)) // 401 = not logged in, which is fine
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="center">Loading…</p>;
  return <AuthContext value={{ user, setUser }}>{children}</AuthContext>;
}

export function useAuth(): AuthState {
  const auth = use(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>');
  return auth;
}
