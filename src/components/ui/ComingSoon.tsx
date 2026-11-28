import type { ReactNode } from 'react';

/** Marks a pillar area that later threads will build out. */
export function ComingSoon({ phase, children }: { phase: string; children: ReactNode }) {
  return (
    <div className="card border-l-4 border-brand-yellow">
      <p className="text-xs font-semibold uppercase tracking-wider text-brand-blue">{phase}</p>
      <div className="mt-1 text-ink-muted">{children}</div>
    </div>
  );
}
