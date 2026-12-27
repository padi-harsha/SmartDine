import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="font-mono text-sm font-bold uppercase tracking-[0.25em] text-amber-dark">
        Error 404
      </p>
      <h1 className="mt-2 font-serif text-4xl font-bold text-ink">Page Not Found</h1>
      <p className="mt-3 text-sm text-ink-muted">
        The table route or menu page you requested could not be found.
      </p>
      <div className="mt-7 flex gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-md bg-earth px-5 py-2.5 text-sm font-semibold text-ivory hover:bg-earth-dark"
        >
          <ArrowLeft className="h-4 w-4" /> Home
        </Link>
        <Link
          to="/menu"
          className="rounded-md border border-earth/25 px-5 py-2.5 text-sm font-semibold text-earth hover:bg-ivory-200"
        >
          Browse Menu
        </Link>
      </div>
    </div>
  );
}
