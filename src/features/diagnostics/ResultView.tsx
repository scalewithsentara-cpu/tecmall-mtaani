import { Link } from 'react-router-dom';
import { AlertTriangle, HelpCircle, MapPin, MessageCircle, ShieldAlert, Wrench } from 'lucide-react';
import type { Confidence, Likelihood } from '../../../shared/diagnostics';
import type { Session } from './data';
import type { Strings } from './i18n';

const CONFIDENCE_STYLE: Record<Confidence, string> = {
  low: 'bg-amber-100 text-amber-900',
  medium: 'bg-brand-blue-50 text-brand-navy',
  high: 'bg-emerald-100 text-emerald-900',
};

const LIKELIHOOD_STYLE: Record<Likelihood, string> = {
  low: 'bg-surface text-ink-muted',
  medium: 'bg-brand-blue-50 text-brand-blue',
  high: 'bg-brand-blue text-white',
};

/** Shows a diagnosis so uncertainty is impossible to miss (brief 2.1). */
export function ResultView({ session, t }: { session: Session; t: Strings }) {
  const r = session.result!;

  if (!r.inScope) {
    return (
      <div className="card space-y-2">
        <p className="font-semibold">{t.outOfScope}</p>
        <p className="text-ink-muted">{r.summary}</p>
      </div>
    );
  }

  const nearby = `/nearby?categories=${encodeURIComponent(r.suggestedServiceCategoryIds.join(','))}&from=${session.id}`;

  return (
    <div className="space-y-4">
      {r.safetyWarning && (
        <div role="alert" className="flex gap-3 rounded-2xl bg-red-600 p-4 text-white">
          <ShieldAlert className="h-6 w-6 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">{t.safety}</p>
            <p>{r.safetyWarning}</p>
          </div>
        </div>
      )}

      <section className="card space-y-3">
        <div className={`rounded-xl p-3 ${CONFIDENCE_STYLE[r.confidence]}`}>
          <p className="text-sm font-semibold opacity-80">{t.confidence}</p>
          <p className="font-bold">{t.confidenceLevels[r.confidence]}</p>
          <p className="text-sm">{t.confidenceExplain[r.confidence]}</p>
        </div>
        <p className="text-lg">{r.summary}</p>
      </section>

      {r.possibleCauses.length > 0 && (
        <section className="card">
          <h2 className="font-bold">{t.possibleCauses}</h2>
          <ul className="mt-3 space-y-3">
            {r.possibleCauses.map((c) => (
              <li key={c.title} className="rounded-xl bg-surface p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{c.title}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${LIKELIHOOD_STYLE[c.likelihood]}`}>
                    {t.likelihood[c.likelihood]}
                  </span>
                </div>
                {c.explanation && <p className="mt-1 text-sm text-ink-muted">{c.explanation}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {r.steps.length > 0 && (
        <section className="card">
          <h2 className="font-bold">{t.steps}</h2>
          <ol className="mt-3 space-y-3">
            {r.steps.map((s) => (
              <li key={s.order} className="flex gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-navy text-sm font-bold text-white">{s.order}</span>
                <div className="pt-0.5">
                  {s.risk === 'caution' && (
                    <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" /> {t.caution}
                    </span>
                  )}
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {r.followUpQuestions.length > 0 && (
        <section className="card border-l-4 border-brand-yellow">
          <h2 className="flex items-center gap-2 font-bold">
            <HelpCircle className="h-5 w-5 text-brand-blue" aria-hidden="true" /> {t.questions}
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-6">
            {r.followUpQuestions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-ink-muted">{t.questionsHint}</p>
          <Link
            to="/diagnostics"
            state={{ prefill: { device: session.device, problem: session.problem } }}
            className="btn-ghost mt-3"
          >
            {t.refine}
          </Link>
        </section>
      )}

      {(r.recommendProfessional || r.suggestedServiceCategoryIds.length > 0) && (
        <section className="card bg-brand-navy text-white">
          <h2 className="flex items-center gap-2 font-bold">
            <Wrench className="h-5 w-5 text-brand-yellow" aria-hidden="true" />
            {r.recommendProfessional ? t.seePro : t.findPro}
          </h2>
          {r.recommendProfessional && <p className="mt-1 text-white/80">{t.seeProBody}</p>}
          {r.suggestedServiceCategoryIds.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {r.suggestedServiceCategoryIds.map((id) => (
                <span key={id} className="rounded-full bg-white/10 px-3 py-1 text-sm">
                  {t.services[id]}
                </span>
              ))}
            </div>
          )}
          <Link to={nearby} className="btn-accent mt-4">
            <MapPin className="h-4 w-4" aria-hidden="true" /> {t.findPro}
          </Link>
        </section>
      )}

      <ShareResult summary={r.summary} t={t} />

      <p className="rounded-xl bg-surface p-3 text-sm text-ink-muted">{r.disclaimer}</p>
    </div>
  );
}

/**
 * Lets the person pass TechMtaani on: a WhatsApp message with the short summary and a link
 * to start their own free check (?ref=share, counted in Admin > Group links). The private
 * diagnosis itself is never linked.
 */
function ShareResult({ summary, t }: { summary: string; t: Strings }) {
  const short = summary.length > 160 ? `${summary.slice(0, 157).trimEnd()}...` : summary;
  const text = t.shareText.replace('{summary}', short).replace('{link}', 'https://techmtaani.online/diagnostics?ref=share');
  return (
    <section className="card flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-ink-muted sm:max-w-sm">{t.shareHint}</p>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(text)}`}
        target="_blank"
        rel="noreferrer"
        className="btn-primary bg-emerald-600 py-2 text-sm hover:bg-emerald-700"
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" /> {t.share}
      </a>
    </section>
  );
}
