import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <section className="not-found panel">
      <p className="code" aria-hidden="true">
        404
      </p>
      <h1>Page not found</h1>
      <p className="muted">
        That link may be outdated or mistyped. Head back to Discover and browse available items.
      </p>
      <Link to="/items" className="btn">
        Go to Discover
      </Link>
    </section>
  );
}