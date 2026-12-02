/**
 * Loading placeholder: grey shimmer shapes in the rough shape of the content,
 * so a page never looks empty or broken while it loads. Name kept for its many callers.
 */
export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3 py-2">
      <span className="sr-only">{label}…</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-4 rounded-2xl bg-surface-raised p-4 ring-1 ring-brand-navy/5" aria-hidden="true">
          <div className="skeleton h-14 w-14 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-4" style={{ width: `${70 - i * 12}%` }} />
            <div className="skeleton h-3" style={{ width: `${45 + i * 8}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}
