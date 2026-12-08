import { Link } from 'react-router';

/** Shown for unknown URLs, and for things you may not see (like the API, it doesn't say which). */
export function NotFoundPage() {
  return (
    <>
      <h1>Page not found</h1>
      <p>This page doesn't exist, or you don't have access to it.</p>
      <Link to="/">Back to the home page</Link>
    </>
  );
}
