import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, MapPin, Store, Trash2 } from 'lucide-react';
import { AlertsCard } from '../../components/ui/AlertsCard';
import type { Locale } from '../../../shared/diagnostics';
import { BATTERY_DEVICES, batteryLevel, batteryPoints, gadgetName, parseBattery, quickVerdict } from '../../../shared/gadgets';
import { BatteryChart, BatteryMeter } from './Battery';
import { deleteGadget, isDue, recordCheck, setGadgetReminders, type Gadget } from './data';
import { shortDay, type GadgetStrings } from './i18n';

/** Router state that starts a question about a saved gadget (read by NewDiagnosis). */
function askState(g: Gadget) {
  return { prefill: { gadgetId: g.id, device: { categoryId: g.categoryId, brand: g.brand, model: g.model, description: null } } };
}

export function GadgetView({ gadgets, locale, t }: { gadgets: Gadget[]; locale: Locale; t: GadgetStrings }) {
  const { gadgetId } = useParams();
  const navigate = useNavigate();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const g = gadgets.find((x) => x.id === gadgetId);

  const back = (
    <Link to="/gadgets" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-blue">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t.all}
    </Link>
  );
  if (!g) {
    return (
      <div className="space-y-4">
        {back}
        <p className="card">{t.notFound}</p>
      </div>
    );
  }

  const points = batteryPoints(g.checks);
  const now = points.at(-1);
  const level = now && batteryLevel(now.battery);
  const drop = points.length > 1 ? points[0].battery - now!.battery : null;
  const last = g.checks.at(-1);
  const hasBattery = BATTERY_DEVICES.includes(g.categoryId);

  return (
    <div className="space-y-5">
      {back}

      <section className="card space-y-5 sm:p-8">
        <div>
          <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{gadgetName(g)}</h1>
          <p className="mt-1 text-ink-muted">
            {last?.verdict ? t.verdict[last.verdict] : t.noCheck}
            {!isDue(g) && `. ${t.nextCheck.replace('{date}', shortDay(g.nextCheckAt.toMillis(), locale))}.`}
          </p>
        </div>

        {now && level ? (
          <div className="grid items-center gap-x-10 gap-y-5 lg:grid-cols-2">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <BatteryMeter percent={now.battery} large />
                <div className="min-w-0">
                  <p className="text-sm text-ink-muted">{t.battery}</p>
                  <p className="text-4xl font-bold leading-none">{now.battery}%</p>
                  <p className="mt-1 font-semibold">{t.level[level]}</p>
                </div>
              </div>
              <p className="max-w-prose">
                {t.levelBody[level]}
                {drop != null && ` ${(drop > 0 ? t.dropped.replace('{n}', String(drop)) : t.steady).replace('{date}', shortDay(points[0].at, locale))}`}
              </p>
              {level === 'worn' && (
                <Link to="/nearby?categories=battery-replacement" className="btn-accent">
                  <MapPin className="h-4 w-4" aria-hidden="true" /> {t.findBattery}
                </Link>
              )}
            </div>
            <div className="w-full max-w-md">
              <BatteryChart checks={g.checks} locale={locale} t={t} />
            </div>
          </div>
        ) : (
          hasBattery && <p className="text-ink-muted">{t.batteryUnknown}</p>
        )}
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <QuickCheck key={g.id} gadget={g} hasBattery={hasBattery} t={t} />

          <div className="grid gap-2 sm:grid-cols-2">
            <Link to="/diagnostics?ask=health" state={askState(g)} className="btn-ghost">
              {t.fullCheck}
            </Link>
            <Link to="/diagnostics" state={askState(g)} className="btn-ghost">
              {t.ask}
            </Link>
          </div>
        </div>

        {g.checks.length > 0 && (
          <section className="card">
            <h2 className="font-bold">{t.history}</h2>
            <ul className="mt-1 divide-y divide-brand-navy/8">
              {[...g.checks].reverse().map((c) => {
                const row = (
                  <>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{shortDay(c.at, locale)}</span>
                      <span className="block text-sm text-ink-muted">{c.sessionId ? t.full : t.quick}</span>
                    </span>
                    <span className="text-right text-sm">
                      {c.battery != null && <span className="block text-base font-bold">{c.battery}%</span>}
                      {c.verdict && <span className="block text-ink-muted">{t.verdict[c.verdict]}</span>}
                    </span>
                  </>
                );
                return (
                  <li key={`${c.at}-${c.sessionId}`}>
                    {c.sessionId ? (
                      <Link to={`/diagnostics/${c.sessionId}`} className="flex items-center gap-3 py-3 hover:text-brand-blue">
                        {row}
                      </Link>
                    ) : (
                      <span className="flex items-center gap-3 py-3">{row}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>

      {last?.verdict === 'good' && (
        <section className="card flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-muted">{t.sellTitle}</p>
          <Link to="/business?start=sell" className="btn-ghost">
            <Store className="h-4 w-4" aria-hidden="true" /> {t.sellCta}
          </Link>
        </section>
      )}

      <label className="flex items-center gap-2 font-medium">
        <input
          type="checkbox"
          className="h-5 w-5 accent-brand-blue"
          checked={!g.remindersOff}
          onChange={(e) => setGadgetReminders(g.id, e.target.checked).catch((err) => console.error('Could not change reminders', err))}
        />
        {t.remind}
      </label>
      {!g.remindersOff && <AlertsCard who="gadget" />}

      <button
        type="button"
        onClick={async () => {
          if (!confirmRemove) {
            setConfirmRemove(true);
            return;
          }
          await deleteGadget(g.id);
          navigate('/gadgets', { replace: true });
        }}
        className="inline-flex items-center gap-2 text-sm font-medium text-ink-muted hover:text-red-700"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" /> {confirmRemove ? t.removeConfirm : t.remove}
      </button>
    </div>
  );
}

/** The monthly check-up: a number and a tap. Does not use the AI. */
function QuickCheck({ gadget: g, hasBattery, t }: { gadget: Gadget; hasBattery: boolean; t: GadgetStrings }) {
  const [open, setOpen] = useState(isDue(g));
  const [battery, setBattery] = useState('');
  const [changed, setChanged] = useState<boolean | null>(null);
  const [done, setDone] = useState<'fine' | 'changed' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const percent = parseBattery(battery);
    if (battery.trim() && percent == null) return setError(t.batteryBad);
    if (changed == null) return setError(t.pickOne);
    setBusy(true);
    setError(null);
    try {
      await recordCheck(g.id, { at: Date.now(), battery: percent, verdict: quickVerdict(percent, changed), sessionId: null });
      setDone(changed ? 'changed' : 'fine');
      setOpen(false);
      setBattery('');
      setChanged(null);
    } catch (err) {
      console.error('Could not save check-up', err);
      setError(t.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  if (done === 'changed') {
    return (
      <section className="rounded-3xl bg-brand-blue p-6 text-white">
        <h2 className="text-xl font-bold">{t.changedTitle}</h2>
        <Link to="/diagnostics?ask=problem" state={askState(g)} className="btn-accent mt-4">
          {t.changedCta}
        </Link>
      </section>
    );
  }
  if (done === 'fine') {
    return (
      <p role="status" className="flex items-center gap-2 rounded-2xl bg-emerald-50 p-4 font-semibold text-emerald-900">
        <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" /> {t.checkDone}
      </p>
    );
  }
  if (!open) {
    return (
      <button type="button" className="btn-primary w-full sm:w-auto" onClick={() => setOpen(true)}>
        {t.checkTitle}
      </button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5 rounded-3xl bg-brand-yellow p-6 text-brand-navy" noValidate>
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{t.checkTitle}</h2>
        <p>{t.checkHint}</p>
      </div>
      {hasBattery && (
        <label className="block">
          <span className="font-semibold">{t.batteryNow}</span>
          <span className="block text-sm" id="battery-hint">
            {t.batteryHint}
          </span>
          <span className="relative mt-2 block max-w-36">
            <input
              className="input pr-10 text-xl font-bold"
              inputMode="numeric"
              value={battery}
              onChange={(e) => setBattery(e.target.value)}
              maxLength={4}
              aria-describedby="battery-hint"
            />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xl font-bold text-ink-muted" aria-hidden="true">
              %
            </span>
          </span>
        </label>
      )}
      <fieldset>
        <legend className="font-semibold">{t.how}</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:max-w-md">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              type="button"
              aria-pressed={changed === v}
              onClick={() => setChanged(v)}
              className={`rounded-xl border-2 px-3 py-3 font-semibold transition ${changed === v ? 'border-brand-navy bg-brand-navy text-white' : 'border-transparent bg-white hover:border-brand-navy'}`}
            >
              {v ? t.changed : t.fine}
            </button>
          ))}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy}>
        {busy ? t.saving : t.saveCheck}
      </button>
    </form>
  );
}
