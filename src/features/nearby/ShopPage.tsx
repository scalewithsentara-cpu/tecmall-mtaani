import { useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, Clock, MapPin, MessageCircle, Phone, Send, Stethoscope } from 'lucide-react';
import { Spinner } from '../../components/ui/Spinner';
import { SERVICE_CATEGORY_NAMES, formatKes } from '../../../shared/catalog';
import { formatPhone, normalizePhone, telLink, whatsappLink } from '../../../shared/contact';
import { useAuth } from '../auth/AuthProvider';
import { ensureUserProfile } from '../auth/userProfile';
import { auth } from '../../lib/firebase';
import { createEnquiry, type ContactPreference } from '../enquiries/data';
import { DAY_KEYS, DAY_NAMES } from './myShop';
import { AlertsCard } from '../../components/ui/AlertsCard';
import { useDiagnosisContext, useShop, type DiagnosisContext, type ShopDetail } from './shopData';

/** Public shop page: details, prices, and the three ways to get in touch (call, WhatsApp, enquiry). */
export function ShopPage() {
  const { providerId } = useParams();
  const [params] = useSearchParams();
  const from = params.get('from');
  const { user } = useAuth();
  const { shop, services } = useShop(providerId);
  const diagnosis = useDiagnosisContext(from, user?.uid);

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
          </div>
          {shop.verification?.status === 'verified' ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified
            </span>
          ) : shop.seed ? (
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Sample listing</span>
          ) : null}
        </div>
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
        {isMine && (
          <p className="rounded-xl bg-brand-yellow/30 p-3 text-sm">
            This is how customers see your shop. <Link to="/nearby/my-shop" className="font-semibold text-brand-blue underline">Manage your shop</Link>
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
                <a href={telLink(phone)} className="btn-primary">
                  <Phone className="h-4 w-4" aria-hidden="true" /> Call {formatPhone(phone)}
                </a>
              )}
              {whatsapp && (
                <a href={whatsappLink(whatsapp, waText)} target="_blank" rel="noreferrer" className="btn-ghost border-emerald-600/30 text-emerald-700 hover:border-emerald-600 hover:text-emerald-800">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
                </a>
              )}
            </div>
            <EnquiryForm shop={shop} diagnosis={diagnosis} />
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

      <Hours shop={shop} />
    </div>
  );
}

function DiagnosisNote({ d }: { d: DiagnosisContext }) {
  return (
    <p className="flex items-start gap-2 rounded-xl bg-brand-blue-50 p-3 text-sm text-brand-navy">
      <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" aria-hidden="true" />
      <span>
        Your Smart Diagnostics result{d.device ? ` for your ${d.device}` : ''} will be shared with your enquiry, so the shop knows what's wrong before you arrive.
      </span>
    </p>
  );
}

function Hours({ shop }: { shop: ShopDetail }) {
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

const NAME_KEY = 'techmall.enquiryName';
function rememberedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

const PREFS: { id: ContactPreference; label: string }[] = [
  { id: 'in_app', label: 'Here on TechMtaani' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'phone', label: 'Phone call' },
];

function EnquiryForm({ shop, diagnosis }: { shop: ShopDetail; diagnosis: DiagnosisContext | null }) {
  const { user, signInAnonymously } = useAuth();
  const [name, setName] = useState(() => (user && !user.isAnonymous && user.displayName) || rememberedName());
  const [message, setMessage] = useState('');
  const [pref, setPref] = useState<ContactPreference>('in_app');
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);

  if (sentId)
    return (
      <div className="rounded-xl bg-emerald-50 p-4 text-emerald-900">
        <p className="font-semibold">Enquiry sent to {shop.displayName}.</p>
        <p className="text-sm">
          {pref === 'in_app' ? "You'll see their reply in your enquiries." : `They'll reply by ${pref === 'whatsapp' ? 'WhatsApp' : 'phone'}, and you can also follow it here.`}
        </p>
        <Link to={`/enquiries/${sentId}`} className="mt-2 inline-flex font-semibold text-brand-blue underline">
          Open your enquiry
        </Link>
        <div className="mt-3">
          <AlertsCard who="customer" />
        </div>
      </div>
    );

  async function submit(e: FormEvent) {
    e.preventDefault();
    const fullMessage = diagnosis
      ? `${message.trim()}\n\n— From Smart Diagnostics —\n${diagnosis.device ? `Device: ${diagnosis.device}\n` : ''}Problem: ${diagnosis.problem}\n${diagnosis.summary ? `TechMtaani's assessment: ${diagnosis.summary}` : ''}`.trim()
      : message.trim();
    if (!name.trim()) return setProblem('Enter your name so the shop knows who is asking.');
    if (!message.trim() && !diagnosis) return setProblem('Tell the shop what you need help with.');
    const contactValue = pref === 'in_app' ? null : normalizePhone(contact);
    if (pref !== 'in_app' && !contactValue) return setProblem('Enter the number the shop should use, e.g. 0712 345 678.');
    setProblem(null);
    setBusy(true);
    try {
      if (!auth?.currentUser) await signInAnonymously();
      const me = auth!.currentUser!;
      await ensureUserProfile(me);
      const id = await createEnquiry(me, {
        providerId: shop.id,
        name,
        subject: diagnosis ? `From Smart Diagnostics${diagnosis.device ? `: ${diagnosis.device}` : ''}` : 'Enquiry',
        message: fullMessage.slice(0, 4000),
        contactPreference: pref,
        contactValue,
        diagnosticSessionId: diagnosis?.id ?? null,
      });
      setSentId(id);
      try {
        localStorage.setItem(NAME_KEY, name.trim());
      } catch {
        // Private mode: the name just isn't remembered.
      }
    } catch (err) {
      console.error('enquiry', err);
      setProblem("We couldn't send your enquiry. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 border-t border-brand-navy/10 pt-3" noValidate>
      <p className="font-semibold">Or send an enquiry</p>
      <label className="block space-y-1">
        <span className="text-sm font-semibold">Your name</span>
        <input className="input" value={name} maxLength={80} autoComplete="name" onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold">{diagnosis ? 'Anything to add? (optional)' : 'What do you need?'}</span>
        <textarea
          className="input min-h-24"
          value={message}
          maxLength={3000}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={diagnosis ? 'e.g. Can you fix it today? Roughly how much?' : 'e.g. My Samsung A15 screen is cracked. How much and how long?'}
        />
      </label>
      <fieldset className="space-y-1">
        <legend className="text-sm font-semibold">How should they reply?</legend>
        <div className="flex flex-wrap gap-2">
          {PREFS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={pref === p.id}
              onClick={() => setPref(p.id)}
              className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${pref === p.id ? 'bg-brand-navy text-white' : 'bg-surface text-brand-navy ring-1 ring-brand-navy/15'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </fieldset>
      {pref !== 'in_app' && (
        <label className="block space-y-1">
          <span className="text-sm font-semibold">Your {pref === 'whatsapp' ? 'WhatsApp' : 'phone'} number</span>
          <input className="input" type="tel" inputMode="tel" autoComplete="tel" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="0712 345 678" />
          <span className="block text-xs text-ink-muted">Only {shop.displayName} sees it.</span>
        </label>
      )}
      {!user || user.isAnonymous ? (
        <p className="text-xs text-ink-muted">No account needed. Replies show under Enquiries on this phone or computer.</p>
      ) : null}
      {problem && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {problem}
        </p>
      )}
      <button type="submit" className="btn-accent w-full sm:w-auto" disabled={busy}>
        <Send className="h-4 w-4" aria-hidden="true" /> {busy ? 'Sending…' : 'Send enquiry'}
      </button>
    </form>
  );
}
