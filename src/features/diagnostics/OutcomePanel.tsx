import { useState } from 'react';
import { CheckCircle2, ThumbsDown, ThumbsUp } from 'lucide-react';
import type { OutcomeStatus } from '../../../shared/diagnostics';
import { saveFeedback, saveOutcome, type Session } from './data';
import type { Strings } from './i18n';

const OUTCOMES: Exclude<OutcomeStatus, 'pending'>[] = ['resolved_self', 'resolved_with_provider', 'unresolved', 'abandoned'];

/**
 * Two questions, both reported by the person who needed help (data-model.md section 5):
 * "was this helpful?" (feedback) right away, and, for problems only, "did it solve it?" (the SAO outcome),
 * which they can answer now or when they come back.
 */
export function OutcomePanel({ session, t }: { session: Session; t: Strings }) {
  const isProblem = (session.result?.intent ?? 'problem') === 'problem';
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState(false);
  const outcome = session.outcome?.status && session.outcome.status !== 'pending' ? session.outcome.status : null;

  async function run(action: () => Promise<void>) {
    setError(false);
    try {
      await action();
    } catch (err) {
      console.error('Could not save', err);
      setError(true);
    }
  }

  return (
    <section className="card space-y-5">
      <div>
        <p className="font-semibold">{t.feedbackQ}</p>
        {session.feedback ? (
          <p className="mt-1 text-sm text-ink-muted">{t.thanks}</p>
        ) : (
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn-ghost py-2" onClick={() => run(() => saveFeedback(session.id, true))}>
              <ThumbsUp className="h-4 w-4" aria-hidden="true" /> {t.yes}
            </button>
            <button type="button" className="btn-ghost py-2" onClick={() => run(() => saveFeedback(session.id, false))}>
              <ThumbsDown className="h-4 w-4" aria-hidden="true" /> {t.no}
            </button>
          </div>
        )}
      </div>

      {isProblem && (
        <div>
          <p className="font-semibold">{t.outcomeQ}</p>
          {outcome && !editing ? (
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span className="font-medium">{t.outcomes[outcome]}</span>
              <span className="text-ink-muted">· {t.outcomeSaved}</span>
              <button type="button" className="font-semibold text-brand-blue underline" onClick={() => setEditing(true)}>
                {t.change}
              </button>
            </p>
          ) : (
            <>
              <p className="text-sm text-ink-muted">{t.outcomeHint}</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {OUTCOMES.map((o) => (
                  <button
                    key={o}
                    type="button"
                    aria-pressed={outcome === o}
                    className={`btn-ghost justify-start py-2 text-left text-sm ${outcome === o ? 'border-brand-blue text-brand-blue' : ''}`}
                    onClick={() =>
                      run(async () => {
                        await saveOutcome(session, o);
                        setEditing(false);
                      })
                    }
                  >
                    {t.outcomes[o]}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {t.errors.unknown}
        </p>
      )}
    </section>
  );
}
