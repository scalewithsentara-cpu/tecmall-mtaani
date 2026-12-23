import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, CircleQuestionMark, Eye, HelpCircle, MapPin, MessageCircle, ShieldAlert, ShoppingBag, Store, Wrench, type LucideIcon } from 'lucide-react';
import type { Confidence, Likelihood, Verdict } from '../../../shared/diagnostics';
import type { Session } from './data';
import type { Strings } from './i18n';
import { SaveGadget } from '../gadgets/SaveGadget';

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

const VERDICT: Record<Verdict, { icon: LucideIcon; band: string; badge: string }> = {
  good: { icon: CheckCircle2, band: 'bg-emerald-100 text-emerald-900', badge: 'bg-emerald-100 text-emerald-900' },
  watch: { icon: Eye, band: 'bg-amber-100 text-amber-900', badge: 'bg-amber-100 text-amber-900' },
  act: { icon: AlertTriangle, band: 'bg-red-100 text-red-900', badge: 'bg-red-100 text-red-900' },
  unknown: { icon: CircleQuestionMark, band: 'bg-brand-blue-50 text-brand-navy', badge: 'bg-surface text-ink-muted' },
};

/** Shows an answer so uncertainty is impossible to miss (brief 2.1). */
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

  // Answers from before other kinds of question existed are all problems.
  const intent = r.intent ?? 'problem';
  const kind = intent === 'problem' ? null : intent;
  const verdict = r.verdict ?? 'unknown';
  const VerdictIcon = VERDICT[verdict].icon;
  const findings = r.findings ?? [];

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

      {kind ? (
        <section className="card space-y-3">
          <div className={`flex items-center gap-3 rounded-xl p-4 ${VERDICT[verdict].band}`}>
            <VerdictIcon className="h-7 w-7 shrink-0" aria-hidden="true" />
            <h2 className="text-xl font-bold">{t.verdicts[kind][verdict]}</h2>
          </div>
          <p className="text-lg">{r.summary}</p>
          <p className="text-sm text-ink-muted">
            {t.confidence}: <span className="font-semibold text-ink">{t.confidenceLevels[r.confidence]}</span>
          </p>
        </section>
      ) : (
        <section className="card space-y-3">
          <div className={`rounded-xl p-3 ${CONFIDENCE_STYLE[r.confidence]}`}>
            <p className="text-sm font-semibold opacity-80">{t.confidence}</p>
            <p className="font-bold">{t.confidenceLevels[r.confidence]}</p>
            <p className="text-sm">{t.confidenceExplain[r.confidence]}</p>
          </div>
          <p className="text-lg">{r.summary}</p>
        </section>
      )}

      {kind && findings.length > 0 && (
        <section className="card">
          <h2 className="font-bold">{t.findings[kind]}</h2>
          <ul className="mt-1 divide-y divide-brand-navy/8">
            {findings.map((f) => (
              <li key={f.title} className="py-3 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <span className="font-semibold">{f.title}</span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${VERDICT[f.status].badge}`}>{t.findingStatus[f.status]}</span>
                </div>
                {f.detail && <p className="mt-0.5 text-sm text-ink-muted">{f.detail}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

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
          <h2 className="font-bold">{kind ? t.nextSteps[kind] : t.steps}</h2>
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
            to={r.intent ? `/diagnostics?ask=${r.intent}` : '/diagnostics'}
            state={{ prefill: { device: session.device, problem: session.problem, gadgetId: session.gadgetId } }}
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
          {r.recommendProfessional && <p className="mt-1 text-white/80">{kind === 'buying' ? t.seeProBuying : t.seeProBody}</p>}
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

      {(kind === 'buying' || r.considerReplacing) && (
        <section className="card flex flex-wrap items-center justify-between gap-3">
          <div className="sm:max-w-sm">
            <h2 className="font-bold">{r.considerReplacing && kind !== 'buying' ? t.replaceTitle : t.shopTitle}</h2>
            <p className="text-sm text-ink-muted">{t.shopBody}</p>
          </div>
          <Link to="/marketplace" className="btn-ghost">
            <ShoppingBag className="h-4 w-4" aria-hidden="true" /> {t.shopCta}
          </Link>
        </section>
      )}

      {kind === 'health' && verdict === 'good' && (
        <section className="card flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-muted sm:max-w-sm">{t.sellBody}</p>
          <Link to="/business?start=sell" className="btn-ghost">
            <Store className="h-4 w-4" aria-hidden="true" /> {t.sellCta}
          </Link>
        </section>
      )}

      <SaveGadget session={session} locale={session.locale} />

      <ShareResult summary={r.summary} text={kind ? t.shareTextAnswer : t.shareText} t={t} />

      <p className="rounded-xl bg-surface p-3 text-sm text-ink-muted">{r.disclaimer}</p>
    </div>
  );
}

/**
 * Lets the person pass TechMtaani on: a WhatsApp message with the short summary and a link
 * to start their own free check (?ref=share, counted in Admin > Group links). The private
 * diagnosis itself is never linked.
 */
function ShareResult({ summary, text: template, t }: { summary: string; text: string; t: Strings }) {
  const short = summary.length > 160 ? `${summary.slice(0, 157).trimEnd()}...` : summary;
  const text = template.replace('{summary}', short).replace('{link}', 'https://techmtaani.online/diagnostics?ref=share');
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
