import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { api } from './api.ts';
import { useAuth } from './auth.tsx';

/** The frame around every logged-in page: top bar, sidebar, content. Not logged in? Off to /login. */
export function Layout() {
  const { user, setUser } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  // On a phone the sidebar covers the page: close it once you've picked a page.
  useEffect(() => setMenuOpen(false), [pathname]);

  if (!user) return <Navigate to="/login" replace />;

  async function logout() {
    await api.post('/auth/logout');
    setUser(null);
  }

  return (
    <div className={menuOpen ? 'shell menu-open' : 'shell'}>
      <header className="topbar">
        <button
          className="icon menu-button"
          aria-label="Menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          ☰
        </button>
        <strong className="brand">Time Tracker</strong>
        <span className="spacer" />
        <NavLink to="/account">{user.name}</NavLink>
        <button onClick={logout}>Log out</button>
      </header>

      <nav className="sidebar" aria-label="Main">
        <p className="section">Track</p>
        <NavLink to="/" end>
          <span aria-hidden>⏱</span> Time tracker
        </NavLink>
        <NavLink to="/timesheet">
          <span aria-hidden>▦</span> Timesheet
        </NavLink>
        <p className="section">Manage</p>
        <NavLink to="/projects">
          <span aria-hidden>📁</span> Projects
        </NavLink>
        {user.role === 'admin' && (
          <NavLink to="/team">
            <span aria-hidden>👥</span> Team
          </NavLink>
        )}
        <NavLink to="/clients">
          <span aria-hidden>🏢</span> Clients
        </NavLink>
        <NavLink to="/tags">
          <span aria-hidden>🏷</span> Tags
        </NavLink>
      </nav>

      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
