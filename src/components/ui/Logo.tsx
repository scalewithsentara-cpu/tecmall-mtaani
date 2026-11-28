import { Link } from 'react-router-dom';

/** Placeholder symbol + wordmark until the final logo asset is supplied. */
export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#075BFF" />
      <path d="M16 20h32v8H36v20h-8V28H16z" fill="#fff" />
      <circle cx="46" cy="44" r="5" fill="#FFD43B" />
    </svg>
  );
}

export function Logo({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label="TechMtaani home">
      <LogoMark />
      <span className={`text-xl font-bold tracking-tight ${tone === 'light' ? 'text-white' : 'text-brand-navy'}`}>
        Tech<span className="text-brand-yellow">Mtaani</span>
      </span>
    </Link>
  );
}
