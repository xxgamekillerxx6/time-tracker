import { Navigate, NavLink, Outlet } from 'react-router';
import { api } from './api.ts';
import { useAuth } from './auth.tsx';

/** The frame around every logged-in page. Not logged in? Off to /login. */
export function Layout() {
  const { user, setUser } = useAuth();
  if (!user) return <Navigate to="/login" replace />;

  async function logout() {
    await api.post('/auth/logout');
    setUser(null);
  }

  return (
    <div className="app">
      <nav className="nav">
        <strong>Time Tracker</strong>
        <NavLink to="/" end>
          Home
        </NavLink>
        <NavLink to="/projects">Projects</NavLink>
        <NavLink to="/clients">Clients</NavLink>
        <NavLink to="/tags">Tags</NavLink>
        {user.role === 'admin' && (
          <>
            <NavLink to="/users">Users</NavLink>
            <NavLink to="/groups">Groups</NavLink>
          </>
        )}
        <span className="spacer" />
        <NavLink to="/account">{user.name}</NavLink>
        <button onClick={logout}>Log out</button>
      </nav>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
