import { useMemo, useState } from 'react';
import { ReviewPage } from '../customers/ReviewPage';
import { Link, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { ArrowRight, BadgeCheck, ChevronRight, Clock, House, Info, LocateFixed, MapPin, MessageCircle, MonitorSmartphone, Phone, Search, Store } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Spinner } from '../../components/ui/Spinner';
import { SERVICE_CATEGORIES, SERVICE_CATEGORY_NAMES, formatKes, type ServiceMode } from '../../../shared/catalog';
import { telLink, whatsappLink } from '../../../shared/contact';
import { distanceKm } from '../../../shared/geo';
import { useAuth } from '../auth/AuthProvider';
import { useDirectory, type Provider, type Service } from './data';
import { ShopPage } from './ShopPage';

type Here = { lat: number; lng: number };
type LocState = { status: 'idle' | 'asking' | 'denied' } | { status: 'ok'; here: Here };

const modeText: Record<ServiceMode, [string, typeof Store]> = {
  walk_in: ['Walk-in', Store],
  home_visit: ['Home visits', House],
  remote: ['Remote help', MonitorSmartphone],
};

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export function NearbyPage() {
  return (
    <Routes>
      <Route index element={<Directory />} />
      <Route path="shop/:providerId" element={<ShopPage />} />
      <Route path="review/:jobId" element={<ReviewPage />} />
      {/* Old links: a shop's home is now the Business Hub. */}
      <Route path="my-shop" element={<Navigate to="/business" replace />} />
      <Route path="join" element={<Navigate to="/business" replace />} />
    </Routes>
  );
}

function Directory() {
  const { hasRole } = useAuth();
  const { providers, services, loading, error } = useDirectory();
  const [params, setParams] = useSearchParams();
  // Smart Diagnostics links here with ?categories=a,b
  const selected = useMemo(() => (params.get('categories') ?? '').split(',').filter(Boolean), [params]);
  // ...and ?from=<diagnosis id>, which follows the person to the shop's enquiry form.
  const from = params.get('from');
  const [text, setText] = useState('');
  const [loc, setLoc] = useState<LocState>({ status: 'idle' });

  const servicesByOwner = useMemo(() => {
    const map = new Map<string, Service[]>();
    for (const s of services) map.set(s.ownerUid, [...(map.get(s.ownerUid) ?? []), s]);
    return map;
  }, [services]);

  const shown = useMemo(() => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    const here = loc.status === 'ok' ? loc.here : null;
    return providers
      .filter((p) => selected.length === 0 || p.serviceCategoryIds.some((c) => selected.includes(c)))
      .filter((p) => {
        const hay = `${p.displayName} ${p.headline ?? ''} ${(p.brands ?? []).join(' ')} ${p.location?.area ?? ''} ${p.location?.city ?? ''} ${p.serviceCategoryIds.map((c) => SERVICE_CATEGORY_NAMES[c as keyof typeof SERVICE_CATEGORY_NAMES] ?? c).join(' ')}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      })
      .map((p) => {
        const geo = p.location?.geo;
        return { p, km: here && geo ? distanceKm(here, { lat: geo.latitude, lng: geo.longitude }) : null };
      })
      .sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity) || a.p.displayName.localeCompare(b.p.displayName));
  }, [providers, selected, text, loc]);

  const setCategories = (next: string[]) => {
    const p: Record<string, string> = {};
    if (next.length) p.categories = next.join(',');
    if (from) p.from = from;
    setParams(p, { replace: true });
  };
  const toggle = (id: string) => setCategories(selected.includes(id) ? selected.filter((c) => c !== id) : [...selected, id]);

  const locate = () => {
    if (!navigator.geolocation) return setLoc({ status: 'denied' });
    setLoc({ status: 'asking' });
    navigator.geolocation.getCurrentPosition(
      (pos) => setLoc({ status: 'ok', here: { lat: pos.coords.latitude, lng: pos.coords.longitude } }),
      () => setLoc({ status: 'denied' }),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 },
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader icon={MapPin} title="Nearby Services" subtitle="Find technology professionals close to you.">
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative block flex-1">
            <span className="sr-only">Search services or areas</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
            <input className="input pl-10" placeholder="Search e.g. screen, Samsung, Westlands" value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <button type="button" className="btn-accent" onClick={locate} disabled={loc.status === 'asking'}>
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
            {loc.status === 'ok' ? 'Sorted by distance' : loc.status === 'asking' ? 'Finding you…' : 'Use my location'}
          </button>
        </div>
        {loc.status === 'denied' && (
          <p className="mt-2 text-sm text-white/80">We couldn't get your location. Allow location access in your browser, or search by area instead.</p>
        )}
      </PageHeader>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Services">
        <Chip active={selected.length === 0} onClick={() => setCategories([])}>All services</Chip>
        {SERVICE_CATEGORIES.map((id) => (
          <Chip key={id} active={selected.includes(id)} onClick={() => toggle(id)}>
            {SERVICE_CATEGORY_NAMES[id]}
          </Chip>
        ))}
      </div>

      {loading ? (
        <Spinner label="Finding professionals" />
      ) : error ? (
        <p className="card text-ink-muted">We couldn't load professionals right now. Please refresh the page.</p>
      ) : shown.length === 0 ? (
        <p className="card text-ink-muted">No professionals match yet. Try fewer filters or another area.</p>
      ) : (
        <>
          <p className="text-sm text-ink-muted">{shown.length} professionals</p>
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {shown.map(({ p, km }) => (
              <li key={p.id}>
                <ProviderCard provider={p} km={km} services={servicesByOwner.get(p.id) ?? []} highlight={selected} from={from} />
              </li>
            ))}
          </ul>
        </>
      )}

      <Link to="/business" className="card tap flex items-center justify-between gap-4 bg-brand-yellow ring-0 transition hover:brightness-95">
        <span>
          <span className="block font-bold text-brand-navy">{hasRole('provider') ? 'Manage your shop' : 'Do you run a repair or gadget shop?'}</span>
          <span className="block text-sm text-brand-navy/75">
            {hasRole('provider') ? 'Enquiries, services, prices and opening hours.' : 'List it free and get enquiries from customers nearby.'}
          </span>
        </span>
        <ArrowRight className="h-5 w-5 shrink-0 text-brand-navy" aria-hidden="true" />
      </Link>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
        active ? 'bg-brand-navy text-white' : 'bg-surface-raised text-brand-navy ring-1 ring-brand-navy/10 hover:ring-brand-blue'
      }`}
    >
      {children}
    </button>
  );
}

function formatKm(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m away` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km away`;
}

function ProviderCard({ provider: p, km, services, highlight, from }: { provider: Provider; km: number | null; services: Service[]; highlight: string[]; from: string | null }) {
  const today = p.hours?.[DAYS[new Date().getDay()]];
  const sorted = [...services].sort((a, b) => Number(highlight.includes(b.categoryId)) - Number(highlight.includes(a.categoryId)));
  const href = `/nearby/shop/${p.id}${from ? `?from=${encodeURIComponent(from)}` : ''}`;
  return (
    <article className="card flex h-full flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        {p.photoURL && <img src={p.photoURL} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-xl object-cover ring-1 ring-brand-navy/10" />}
        <div className="min-w-0 flex-1">
          <h2 className="font-bold leading-snug">
            <Link to={href} className="hover:text-brand-blue hover:underline">
              {p.displayName}
            </Link>
          </h2>
          {p.headline && <p className="text-sm text-ink-muted">{p.headline}</p>}
        </div>
        {p.verification?.status === 'verified' ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified
          </span>
        ) : p.seed ? (
          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Sample listing</span>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-4 w-4 text-brand-blue" aria-hidden="true" />
          {[p.location?.area, p.location?.city].filter(Boolean).join(', ')}
          {km != null && <strong className="ml-1 text-brand-navy">· {formatKm(km)}</strong>}
        </span>
        {today && (
          <span className="inline-flex items-center gap-1">
            <Clock className="h-4 w-4 text-brand-blue" aria-hidden="true" /> Today {today.replace('-', ' to ')}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {p.serviceModes.map((m) => {
          const [label, Icon] = modeText[m] ?? [m, Store];
          return (
            <span key={m} className="inline-flex items-center gap-1 rounded-full bg-brand-blue-50 px-2.5 py-1 text-xs font-semibold text-brand-blue">
              <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
              {m === 'home_visit' && p.serviceRadiusKm ? ` (${p.serviceRadiusKm} km)` : ''}
            </span>
          );
        })}
      </div>

      {sorted.length > 0 && (
        <ul className="divide-y divide-brand-navy/5 rounded-2xl bg-surface px-3">
          {sorted.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>
                <span className="font-medium">{s.title}</span>
                {s.turnaround && <span className="block text-xs text-ink-muted">{s.turnaround}</span>}
              </span>
              {s.priceFrom != null && <span className="shrink-0 font-semibold text-brand-blue">from {formatKes(s.priceFrom)}</span>}
            </li>
          ))}
        </ul>
      )}

      {p.seed ? (
        <p className="mt-auto flex items-start gap-1.5 text-xs text-ink-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> An example of how professionals will appear. Contact details and enquiries come with real listings.
        </p>
      ) : (
        <div className="mt-auto flex flex-wrap gap-2">
          {p.contact?.phone && (
            <a href={telLink(p.contact.phone)} className="btn-primary px-3 py-2 text-sm">
              <Phone className="h-4 w-4" aria-hidden="true" /> Call
            </a>
          )}
          {p.contact?.whatsapp && (
            <a href={whatsappLink(p.contact.whatsapp, `Hello ${p.displayName}, I found you on TechMtaani.`)} target="_blank" rel="noreferrer" className="btn-ghost px-3 py-2 text-sm text-emerald-700">
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
            </a>
          )}
          <Link to={href} className="btn-ghost px-3 py-2 text-sm">
            Send enquiry <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}
    </article>
  );
}
