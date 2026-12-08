/** Shown when a page crashes, instead of React Router's developer error screen. */
export function ErrorPage() {
  return (
    <div className="app">
      <main>
        <h1>Something went wrong</h1>
        <p>Reload the page. If it keeps happening, tell an admin what you were doing.</p>
        {/* A full page load, not <Link>: the app's own state may be what broke. */}
        <a href="/">Back to the home page</a>
      </main>
    </div>
  );
}
