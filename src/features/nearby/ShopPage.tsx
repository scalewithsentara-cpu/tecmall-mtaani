import { Link, useParams, useSearchParams } from 'react-router-dom';
import { BnakMemberPill } from '../partners/Bnak';
import { showBnakBadge } from '../../../shared/partners';
import { ArrowLeft, BadgeCheck, Clock, MapPin, MessageCircle, Phone, ShoppingBag, Stethoscope, Truck } from 'lucide-react';
import { Spinner } from '../../components/ui/Spinner';
import { SERVICE_CATEGORY_NAMES, formatKes } from '../../../shared/catalog';
import { formatPhone, telLink, whatsappLink } from '../../../shared/contact';
import { useAuth } from '../auth/AuthProvider';
import { EnquiryForm } from '../enquiries/EnquiryForm';
import { RatingSummary, ShopReviews } from '../customers/Reviews';
import { SaveShopButton } from '../customers/SaveShopButton';
import { DAY_KEYS, DAY_NAMES } from './myShop';
import { countShop, useCountShopView } from '../../lib/shopViews';
import { useDiagnosisContext, useShop, type DiagnosisContext, type ShopDetail } from './shopData';

/** Public shop page: details, prices, and the three ways to get in touch (call, WhatsApp, enquiry). */
export function ShopPage({ providerId: fixedId }: { providerId?: string } = {}) {
  const route = useParams();
  const providerId = fixedId ?? route.providerId;
  const [params] = useSearchParams();
  const from = params.get('from');
  const { user } = useAuth();
  const { shop, services } = useShop(providerId);
  const diagnosis = useDiagnosisContext(from, user?.uid);
  useCountShopView(shop ? (shop.ownerUid ?? shop.id) : null, shop?.seed);

  if (shop === undefined) return <Spinner label="Loading shop" />;
  if (shop === null)
    return (
      <div className="card space-y-3">
        <p className="font-semibold">This shop isn't available right now.</p>
        <Link to="/nearby" className="btn-ghost">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Nearby Services
        </Link>
      </div>
    );

  const isMine = user?.uid === shop.id;
  const back = from ? `/nearby?from=${encodeURIComponent(from)}` : '/nearby';
  const phone = shop.contact?.phone;
  const whatsapp = shop.contact?.whatsapp;
  const waText = diagnosis
    ? `Hello ${shop.displayName}, I found you on TechMtaani. ${diagnosis.device ? `My ${diagnosis.device}: ` : ''}${diagnosis.problem.slice(0, 300)}`
    : `Hello ${shop.displayName}, I found you on TechMtaani.`;

  return (
    <div className="space-y-4">
      <Link to={back} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-blue">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All professionals
      </Link>

      <header className="card space-y-3">
        <div className="flex items-start justify-between gap-3">
          {shop.photoURL && <img src={shop.photoURL} alt="" className="h-14 w-14 shrink-0 rounded-2xl object-cover ring-1 ring-brand-navy/10" />}
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold">{shop.displayName}</h1>
            {shop.headline && <p className="text-ink-muted">{shop.headline}</p>}
            {showBnakBadge(shop) && (
              <div className="mt-1.5">
                <BnakMemberPill />
              </div>
            )}
          </div>
          {shop.verification?.status === 'verified' ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified
            </span>
          ) : shop.seed ? (
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Sample listing</span>
          ) : null}
        </div>
        {!shop.seed && (
          <div className="flex flex-wrap items-center gap-3">
            <RatingSummary shopUid={shop.ownerUid ?? shop.id} />
            <SaveShopButton shopUid={shop.ownerUid ?? shop.id} shopName={shop.displayName} path={`/nearby/shop/${shop.id}`} />
          </div>
        )}
        <p className="flex items-start gap-1.5 text-sm text-ink-muted">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" aria-hidden="true" />
          {[shop.location?.address, shop.location?.area, shop.location?.city].filter(Boolean).join(', ')}
        </p>
        {shop.bio && <p className="whitespace-pre-line">{shop.bio}</p>}
        {shop.photoUrls && shop.photoUrls.length > 0 && (
          <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Shop photos">
            {shop.photoUrls.map((u) => (
              <li key={u} className="shrink-0">
                <a href={u} target="_blank" rel="noreferrer">
                  <img src={u} alt="" loading="lazy" className="h-28 w-36 rounded-xl object-cover ring-1 ring-brand-navy/10" />
                </a>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-1.5">
          {shop.serviceCategoryIds.map((c) => (
            <span key={c} className="rounded-full bg-brand-blue-50 px-2.5 py-1 text-xs font-semibold text-brand-blue">
              {SERVICE_CATEGORY_NAMES[c as keyof typeof SERVICE_CATEGORY_NAMES] ?? c}
            </span>
          ))}
        </div>
        {shop.brands && shop.brands.length > 0 && (
          <p className="text-sm">
            <span className="font-semibold">Works on:</span> {shop.brands.join(', ')}
          </p>
        )}
        {shop.offers?.includes('sales') && (
          <Link to={`/marketplace/seller/${shop.id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-blue">
            <ShoppingBag className="h-4 w-4" aria-hidden="true" /> Also sells gadgets: see their products
            {shop.delivery && (
              <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                <Truck className="h-3.5 w-3.5" aria-hidden="true" /> Delivers
              </span>
            )}
          </Link>
        )}
        {isMine && (
          <p className="rounded-xl bg-brand-yellow/30 p-3 text-sm">
            This is how customers see your shop. <Link to="/business" className="font-semibold text-brand-blue underline">Manage your business</Link>
          </p>
        )}
      </header>

      {shop.seed ? (
        <p className="card text-sm text-ink-muted">This is an example listing, so it has no contact details. Real shops can be called, messaged on WhatsApp or sent an enquiry here.</p>
      ) : (
        !isMine && (
          <section className="card space-y-3" aria-labelledby="contact">
            <h2 id="contact" className="font-bold">Contact {shop.displayName}</h2>
            {diagnosis && <DiagnosisNote d={diagnosis} />}
            <div className="grid gap-2 sm:grid-cols-2">
              {phone && (
                <a href={telLink(phone)} className="btn-primary" onClick={() => countShop(shop.ownerUid ?? shop.id, 'calls', user?.uid)}>
                  <Phone className="h-4 w-4" aria-hidden="true" /> Call {formatPhone(phone)}
                </a>
              )}
              {whatsapp && (
                <a href={whatsappLink(whatsapp, waText)} target="_blank" rel="noreferrer" onClick={() => countShop(shop.ownerUid ?? shop.id, 'whatsapp', user?.uid)} className="btn-ghost border-emerald-600/30 text-emerald-700 hover:border-emerald-600 hover:text-emerald-800">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
                </a>
              )}
            </div>
            <EnquiryForm
              recipientUid={shop.ownerUid ?? shop.id}
              recipientName={shop.displayName}
              target={{ type: 'provider', id: shop.id }}
              subject={diagnosis ? `From Smart Diagnostics${diagnosis.device ? `: ${diagnosis.device}` : ''}` : 'Enquiry'}
              diagnosis={diagnosis}
            />
          </section>
        )
      )}

      {services.length > 0 && (
        <section className="card" aria-labelledby="prices">
          <h2 id="prices" className="font-bold">Services and prices</h2>
          <ul className="mt-2 divide-y divide-brand-navy/5">
            {services.map((s) => (
              <li key={s.id} className="flex items-start justify-between gap-3 py-3">
                <span>
                  <span className="block font-medium">{s.title}</span>
                  {s.description && <span className="block text-sm text-ink-muted">{s.description}</span>}
                  {s.turnaround && <span className="block text-xs text-ink-muted">{s.turnaround}</span>}
                </span>
                {s.priceFrom != null && <span className="shrink-0 font-semibold text-brand-blue">from {formatKes(s.priceFrom)}</span>}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-muted">Prices are a guide. The shop confirms the final price after checking your device.</p>
        </section>
      )}

      {!shop.seed && <ShopReviews shopUid={shop.ownerUid ?? shop.id} />}
      <Hours shop={shop} />
    </div>
  );
}

export function DiagnosisNote({ d }: { d: DiagnosisContext }) {
  return (
    <p className="flex items-start gap-2 rounded-xl bg-brand-blue-50 p-3 text-sm text-brand-navy">
      <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" aria-hidden="true" />
      <span>
        Your Smart Diagnostics result{d.device ? ` for your ${d.device}` : ''} will be shared with your enquiry, so the shop knows what's wrong before you arrive.
      </span>
    </p>
  );
}

export function Hours({ shop }: { shop: Pick<ShopDetail, 'hours'> }) {
  if (!shop.hours || Object.keys(shop.hours).length === 0) return null;
  const today = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date().getDay()];
  return (
    <section className="card" aria-labelledby="hours">
      <h2 id="hours" className="flex items-center gap-2 font-bold">
        <Clock className="h-4 w-4 text-brand-blue" aria-hidden="true" /> Opening hours
      </h2>
      <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
        {DAY_KEYS.map((d) => (
          <li key={d} className={`flex justify-between rounded-lg px-2 py-1 ${d === today ? 'bg-brand-blue-50 font-semibold' : ''}`}>
            <span>{DAY_NAMES[d]}</span>
            <span>{shop.hours?.[d]?.replace('-', ' to ') ?? 'Closed'}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

