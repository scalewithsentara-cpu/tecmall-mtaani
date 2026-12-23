import { useState, type FormEvent } from 'react';
import { Link, Route, Routes, useNavigate } from 'react-router-dom';
import { ChevronRight, HeartPulse, Info, Plus } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Spinner } from '../../components/ui/Spinner';
import { DEVICE_CATEGORIES, type DeviceCategoryId, type Locale } from '../../../shared/diagnostics';
import { batteryLevel, batteryPoints, gadgetName } from '../../../shared/gadgets';
import { auth } from '../../lib/firebase';
import { useAuth } from '../auth/AuthProvider';
import { ensureUserProfile } from '../auth/userProfile';
import type { Strings } from '../diagnostics/i18n';
import { useLocale } from '../diagnostics/useLocale';
import { BatteryMeter } from './Battery';
import { isDue, saveGadget, useMyGadgets, type Gadget } from './data';
import { GadgetView } from './GadgetView';
import { GADGET_STRINGS, shortDay, type GadgetStrings } from './i18n';

export function GadgetsPage() {
  const { locale, t: ask } = useLocale();
  const { user, loading } = useAuth();
  const t = GADGET_STRINGS[locale];
  const gadgets = useMyGadgets(user?.uid);
  if (loading || (user && !gadgets)) return <Spinner />;

  return (
    <div lang={locale === 'sw-KE' ? 'sw' : 'en'}>
      <Routes>
        <Route index element={<GadgetList gadgets={gadgets ?? []} guest={Boolean(user?.isAnonymous)} locale={locale} t={t} ask={ask} />} />
        <Route path=":gadgetId" element={<GadgetView gadgets={gadgets ?? []} locale={locale} t={t} />} />
      </Routes>
    </div>
  );
}

function GadgetList({ gadgets, guest, locale, t, ask }: { gadgets: Gadget[]; guest: boolean; locale: Locale; t: GadgetStrings; ask: Strings }) {
  const [adding, setAdding] = useState(false);
  const empty = gadgets.length === 0;

  return (
    <div className="space-y-5">
      {empty ? (
        <section className="overflow-hidden rounded-3xl bg-brand-yellow text-brand-navy sm:grid sm:grid-cols-2">
          <img src="/photos/man-checking-phone.webp" alt="" width={640} height={480} className="aspect-[4/3] h-full w-full object-cover sm:order-last" />
          <div className="flex flex-col items-start justify-center p-6 sm:p-10">
            <h1 className="text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{t.emptyTitle}</h1>
            <p className="mt-2 text-lg leading-snug">{t.emptyBody}</p>
            {!adding && (
              <button type="button" className="btn-primary mt-5" onClick={() => setAdding(true)}>
                <Plus className="h-5 w-5" aria-hidden="true" /> {t.add}
              </button>
            )}
          </div>
        </section>
      ) : (
        <PageHeader icon={HeartPulse} title={t.title} subtitle={t.subtitle} />
      )}

      {guest && !empty && (
        <p className="flex gap-2 rounded-xl bg-brand-blue-50 p-3 text-sm">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" aria-hidden="true" />
          <span>
            {t.guest}{' '}
            <Link to="/sign-in" state={{ from: '/gadgets' }} className="font-semibold text-brand-blue underline">
              {t.signIn}
            </Link>
          </span>
        </p>
      )}

      {!empty && (
        <ul className="grid gap-3 md:grid-cols-2">
          {gadgets.map((g) => (
            <li key={g.id}>
              <GadgetCard gadget={g} locale={locale} t={t} />
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <AddGadget locale={locale} t={t} ask={ask} onCancel={() => setAdding(false)} />
      ) : (
        !empty && (
          <button type="button" className="btn-ghost w-full sm:w-auto" onClick={() => setAdding(true)}>
            <Plus className="h-5 w-5" aria-hidden="true" /> {t.add}
          </button>
        )
      )}
    </div>
  );
}

/** One saved gadget: its name, battery and whether a check-up is due. Also used on the homepage. */
export function GadgetCard({ gadget: g, locale, t }: { gadget: Gadget; locale: Locale; t: GadgetStrings }) {
  const battery = batteryPoints(g.checks).at(-1)?.battery ?? null;
  const last = g.checks.at(-1);
  return (
    <Link to={`/gadgets/${g.id}`} className="card tap flex items-center gap-4 hover:ring-brand-blue/40">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg font-bold leading-tight">{gadgetName(g)}</span>
        <span className="mt-0.5 block text-sm text-ink-muted">
          {battery != null ? `${t.battery}: ${t.level[batteryLevel(battery)].toLowerCase()}` : last?.verdict ? t.verdict[last.verdict] : t.noCheck}
        </span>
        <span className="mt-2 block text-sm">
          {isDue(g) ? (
            <span className="rounded-full bg-brand-yellow px-2.5 py-1 font-semibold text-brand-navy">{t.due}</span>
          ) : (
            <span className="text-ink-muted">{t.nextCheck.replace('{date}', shortDay(g.nextCheckAt.toMillis(), locale))}</span>
          )}
        </span>
      </span>
      {battery != null && (
        <span className="flex flex-col items-center gap-1">
          <span className="text-xl font-bold leading-none">{battery}%</span>
          <BatteryMeter percent={battery} />
        </span>
      )}
      <ChevronRight className="h-5 w-5 shrink-0 text-ink-muted" aria-hidden="true" />
    </Link>
  );
}

function AddGadget({ locale, t, ask, onCancel }: { locale: Locale; t: GadgetStrings; ask: Strings; onCancel: () => void }) {
  const { signInAnonymously } = useAuth();
  const navigate = useNavigate();
  const [categoryId, setCategoryId] = useState<DeviceCategoryId>('phone');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!brand.trim() && !model.trim() && !name.trim()) {
      setError(t.needName);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (!auth?.currentUser) await signInAnonymously();
      const user = auth!.currentUser!;
      await ensureUserProfile(user);
      const id = await saveGadget(user, { categoryId, brand: brand.trim() || null, model: model.trim() || null, name: name.trim() || null }, locale);
      navigate(`/gadgets/${id}`);
    } catch (err) {
      console.error('Could not save gadget', err);
      setError(t.saveFailed);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-5" noValidate>
      <fieldset>
        <legend className="font-semibold">{t.addTitle}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {DEVICE_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategoryId(c)}
              aria-pressed={categoryId === c}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                categoryId === c ? 'border-brand-blue bg-brand-blue text-white' : 'border-brand-navy/15 bg-surface hover:border-brand-blue'
              }`}
            >
              {ask.devices[c]}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="text-sm font-semibold">{ask.brand}</span>
          <input className="input mt-1" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder={ask.brandPlaceholder} maxLength={60} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold">{ask.model}</span>
          <input className="input mt-1" value={model} onChange={(e) => setModel(e.target.value)} placeholder={ask.modelPlaceholder} maxLength={80} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold">{t.nickname}</span>
          <input className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} placeholder={t.nicknamePlaceholder} maxLength={40} />
        </label>
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? t.saving : t.save}
        </button>
        <button type="button" className="btn-ghost" onClick={onCancel}>
          {t.cancel}
        </button>
      </div>
    </form>
  );
}
