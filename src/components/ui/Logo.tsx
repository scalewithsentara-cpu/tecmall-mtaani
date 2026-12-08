import { Link } from 'react-router-dom';

/** TechMtaani mark: a yellow neighbourhood pin holding a chat bubble. Same art as public/favicon.svg. */
export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#10234A" />
      <path d="M32 56C32 56 14 39 14 27a18 18 0 0 1 36 0c0 12-18 29-18 29z" fill="#FFD43B" />
      <path d="M25 18h14a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5h-8l-5 4.5V34a5 5 0 0 1-6-5v-6a5 5 0 0 1 5-5z" fill="#075BFF" />
      <circle cx="27" cy="26" r="1.9" fill="#fff" />
      <circle cx="32" cy="26" r="1.9" fill="#fff" />
      <circle cx="37" cy="26" r="1.9" fill="#fff" />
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
