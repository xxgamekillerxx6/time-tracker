import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { AuthProvider } from './auth.tsx';
import { Layout } from './Layout.tsx';
import { AccountPage } from './pages/AccountPage.tsx';
import { ClientsPage } from './pages/ClientsPage.tsx';
import { ErrorPage } from './pages/ErrorPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { ProjectPage } from './pages/ProjectPage.tsx';
import { ProjectsPage } from './pages/ProjectsPage.tsx';
import { TagsPage } from './pages/TagsPage.tsx';
import { TeamPage } from './pages/TeamPage.tsx';
import { TimesheetPage } from './pages/TimesheetPage.tsx';
import { TrackerPage } from './pages/TrackerPage.tsx';
import './styles.css';

const router = createBrowserRouter([
  {
    errorElement: <ErrorPage />, // a page that crashes shows this, wherever it is below
    children: [
      { path: '/login', element: <LoginPage /> },
      {
        element: <Layout />, // every page below needs a logged-in user
        children: [
          { index: true, element: <TrackerPage /> },
          { path: 'timesheet', element: <TimesheetPage /> },
          { path: 'projects', element: <ProjectsPage /> },
          { path: 'projects/:id', element: <ProjectPage /> },
          { path: 'clients', element: <ClientsPage /> },
          { path: 'tags', element: <TagsPage /> },
          { path: 'team', element: <TeamPage /> },
          { path: 'account', element: <AccountPage /> },
          { path: '*', element: <NotFoundPage /> }, // any other URL
        ],
      },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
);
