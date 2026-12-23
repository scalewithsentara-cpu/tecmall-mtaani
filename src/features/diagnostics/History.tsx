import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { watchMySessions, type Session } from './data';
import type { Strings } from './i18n';

/** Recent sessions, with a nudge to report the outcome once the follow-up time has passed. */
export function History({ t }: { t: Strings }) {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<Session[] | null>(null);

  useEffect(() => {
    if (!user) {
      setSessions(null);
      return;
    }
    return watchMySessions(user.uid, setSessions);
  }, [user]);

  if (!user || !sessions || sessions.length === 0) return null;

  const now = Date.now();

  return (
    <section aria-labelledby="diag-history" className="space-y-2">
      <h2 id="diag-history" className="text-lg font-bold">
        {t.history}
      </h2>
      <ul className="space-y-2">
        {sessions.map((s) => {
          const due =
            s.status === 'completed' &&
            s.result?.inScope !== false &&
            (s.result?.intent ?? 'problem') === 'problem' &&
            (!s.outcome || s.outcome.status === 'pending') &&
            (s.followUpAt?.toMillis() ?? Infinity) <= now;
          return (
            <li key={s.id}>
              <Link to={`/diagnostics/${s.id}`} className="card tap flex items-center gap-3 py-3 transition hover:ring-brand-blue/40">
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-ink-muted">
                    {[s.device?.categoryId && t.devices[s.device.categoryId], s.device?.brand, s.device?.model, s.createdAt?.toDate().toLocaleDateString()]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  <span className="block truncate font-medium">{s.problem}</span>
                </span>
                {due ? (
                  <span className="shrink-0 rounded-full bg-brand-yellow px-2.5 py-1 text-xs font-semibold text-brand-navy">{t.followUpDue}</span>
                ) : (
                  <span className="shrink-0 text-xs font-medium text-ink-muted">{t.statuses[s.status]}</span>
                )}
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
