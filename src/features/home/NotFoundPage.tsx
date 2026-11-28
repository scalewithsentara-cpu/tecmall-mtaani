import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="card mx-auto max-w-md text-center">
      <p className="text-5xl font-extrabold text-brand-blue">404</p>
      <p className="mt-2 text-ink-muted">We couldn't find that page.</p>
      <Link to="/" className="btn-primary mt-5">Back to home</Link>
    </div>
  );
}
