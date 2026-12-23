import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Briefcase, Camera, Send, CircleCheck, ExternalLink, Inbox, ListChecks, Package, ShoppingBag, UserRound, Users, Wrench } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Spinner } from '../../components/ui/Spinner';
import { WhatsAppIcon } from '../../components/ui/WhatsAppIcon';
import { AlertsCard } from '../../components/ui/AlertsCard';
import { useAuth } from '../auth/AuthProvider';
import { EnquiryList } from '../enquiries/EnquiriesPage';
import { useEnquiries } from '../enquiries/data';
import { ProfileForm } from '../nearby/ProfileForm';
import { ServicesManager } from '../nearby/ServicesManager';
import { ShopPhotos } from '../nearby/ShopPhotos';
import { EMPTY_PROFILE, requestVerification, saveBusiness, setPublished, useMyBusiness, type MyBusiness, type Offer, type ShopProfile } from '../nearby/myShop';
import { ProductsManager } from './ProductsManager';
import { CustomersTab } from '../customers/CustomersTab';
import { InstantRepliesCard } from '../enquiries/InstantReplies';
import { useReturningSet } from '../customers/data';
import { ShopNumbersCard } from './ShopNumbersCard';
import { ShopLinkCard } from './ShopLinkCard';
import { sendWelcomeEmail } from '../../lib/welcomeEmail';
import { clearInvite, savedInvite } from '../../lib/shopInvite';
import { formatPhone } from '../../../shared/contact';
import { supportWhatsappLink } from '../../../shared/support';
import { SERVICE_CATEGORY_NAMES, PRODUCT_CATEGORY_NAMES } from '../../../shared/catalog';
import type { ShopInvite } from '../../../shared/shopInvite';

/**
 * The Business Hub: where repair shops, gadget sellers and businesses that do both sign
 * up and then run their business on TechMtaani (enquiries, services, products, details).
 */
export function BusinessHubPage() {
  const { user, loading, hasRole } = useAuth();
  const business = useMyBusiness(user && !user.isAnonymous ? user.uid : undefined);

  if (loading) return <Spinner label="Checking your session" />;
  if (!user || user.isAnonymous) return <Landing />;
  if (business === undefined) return <Spinner label="Loading your business" />;
  if (business === null) return <JoinPage uid={user.uid} roles={{ provider: hasRole('provider'), seller: hasRole('seller') }} />;
  return <Dashboard uid={user.uid} business={business} roles={{ provider: hasRole('provider'), seller: hasRole('seller') }} />;
}

const KINDS: { id: Offer | 'both'; title: string; text: string; icon: typeof Wrench }[] = [
  { id: 'repairs', title: 'Repair shops and technicians', text: 'Phone, laptop, TV and other repairs. Show up on Nearby Services and when Smart Diagnostics says a customer needs a professional.', icon: Wrench },
  { id: 'sales', title: 'Gadget shops and sellers', text: 'Phones, laptops, accessories, TVs and more. Shops and sales agents list products with prices on the Marketplace.', icon: ShoppingBag },
  { id: 'both', title: 'Shops that sell and repair', text: 'One business, one inbox: your repairs on Nearby Services and your products on the Marketplace.', icon: Briefcase },
];

const STEPS: { title: string; text: string; icon: typeof Camera }[] = [
  { title: 'Snap it', text: 'Take photos of the phones, laptops and accessories you sell, or of stock at a shop you work with.', icon: Camera },
  { title: 'List it', text: 'Add a price and post it on the TechMtaani Marketplace in about a minute.', icon: ListChecks },
  { title: 'Sell it', text: 'Share your shop link on WhatsApp Status and groups. Buyers call, WhatsApp or message you.', icon: Send },
];

function Landing() {
  const invite = savedInvite();
  return (
    <div className="space-y-5">
      {invite && <InviteHero invite={invite} />}
      {!invite && <section className="relative overflow-hidden rounded-3xl bg-brand-navy px-6 py-10 text-white sm:px-10 sm:py-12">
        <div
          className="pointer-events-none absolute -bottom-16 -right-16 h-56 w-56 rounded-full border border-white/10 shadow-[0_0_0_28px_rgb(255_255_255/0.03),0_0_0_56px_rgb(255_255_255/0.02)] sm:h-80 sm:w-80"
          aria-hidden="true"
        />
        <div className="relative max-w-xl">
          <p className="text-sm font-semibold text-brand-yellow sm:text-base">For gadget shops and sales agents</p>
          <h1 className="mt-2 text-3xl font-bold leading-[1.1] tracking-tight sm:text-5xl">The easiest way to sell gadgets.</h1>
          <p className="mt-3 text-white/75 sm:text-lg">
            Snap a photo, post it, share your link. Buyers reach you on WhatsApp. Free, whether you own a shop or sell for one.
          </p>
          <Link to="/sign-in" state={{ from: '/business?start=sell' }} className="btn-accent mt-6">
            Start selling free <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>}

      <ol className="grid gap-3 sm:grid-cols-3" aria-label="How selling works">
        {STEPS.map(({ title, text, icon: Icon }, i) => (
          <li key={title} className="card">
            <p className="flex items-center gap-2 font-bold">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-yellow text-sm text-brand-navy">{i + 1}</span>
              {title}
              <Icon className="ml-auto h-5 w-5 text-brand-blue" aria-hidden="true" />
            </p>
            <p className="mt-2 text-sm text-ink-muted">{text}</p>
          </li>
        ))}
      </ol>

      {!invite && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-navy/10 bg-surface-raised p-4">
        <p className="flex items-center gap-2">
          <Wrench className="h-5 w-5 shrink-0 text-brand-blue" aria-hidden="true" />
          <span>
            <span className="block font-semibold">Fix phones or laptops?</span>
            <span className="block text-sm text-ink-muted">List your repair services too, and get customers from Smart Diagnostics.</span>
          </span>
        </p>
        <Link to="/sign-in" state={{ from: '/business' }} className="btn-ghost py-2">
          List my repair shop
        </Link>
      </div>}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-navy/10 bg-surface-raised p-4">
        <p>
          <span className="block font-semibold">Questions before you start?</span>
          <span className="block text-sm text-ink-muted">Message the TechMtaani team and we'll help you set up.</span>
        </p>
        <a href={supportWhatsappLink('Hi TechMtaani, I want to sell or list my shop. ')} target="_blank" rel="noreferrer" className="btn-ghost py-2">
          <WhatsAppIcon className="h-5 w-5 text-[#25d366]" /> Ask on WhatsApp
        </a>
      </div>

      <h2 className="px-1 pt-2 text-lg font-bold">Who it's for</h2>
      <KindCards />
    </div>
  );
}

/** What a shop sees when it opens the pre-filled link we sent it. */
function InviteHero({ invite: inv }: { invite: ShopInvite }) {
  const does = [inv.repairs && 'Repairs', inv.sales && 'Sells gadgets'].filter(Boolean).join(' and ');
  const what = [...inv.serviceCategoryIds.map((id) => SERVICE_CATEGORY_NAMES[id]), ...inv.productCategoryIds.map((id) => PRODUCT_CATEGORY_NAMES[id])];
  const rows: [string, string][] = [
    ['Business name', inv.name],
    ...(inv.phone ? [['Phone', formatPhone(inv.phone)] as [string, string]] : []),
    ...(inv.whatsapp ? [['WhatsApp', formatPhone(inv.whatsapp)] as [string, string]] : []),
    ...(inv.area || inv.city ? [['Location', [inv.area, inv.city].filter(Boolean).join(', ')] as [string, string]] : []),
    ...(does ? [['What you do', does] as [string, string]] : []),
    ...(what.length ? [['Categories', what.join(', ')] as [string, string]] : []),
  ];
  return (
    <section className="relative overflow-hidden rounded-3xl bg-brand-navy px-6 py-8 text-white sm:px-10 sm:py-10">
      <div className="relative grid gap-6 sm:grid-cols-[1.1fr_1fr] sm:items-center">
        <div>
          <p className="text-sm font-semibold text-brand-yellow sm:text-base">Karibu, {inv.name}</p>
          <h1 className="mt-2 text-3xl font-bold leading-[1.1] tracking-tight sm:text-4xl">Your free shop page is ready to claim.</h1>
          <p className="mt-3 text-white/75">
            We've filled in your details. Sign in, check them, and your shop goes live. Then add photos of your stock{inv.repairs ? ' or your repair prices' : ''}.
          </p>
          <Link to="/sign-in" state={{ from: inv.sales && !inv.repairs ? '/business?start=sell' : '/business' }} className="btn-accent mt-6">
            Claim my free shop <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="rounded-2xl bg-white p-4 text-brand-navy shadow-lg">
          <p className="flex items-center gap-2 text-sm font-bold">
            <CircleCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" /> Already filled in for you
          </p>
          <dl className="mt-3 space-y-2 text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="flex gap-3 border-b border-brand-navy/5 pb-2 last:border-0 last:pb-0">
                <dt className="w-28 shrink-0 text-ink-muted">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-ink-muted">
            Taken from your public business listing. Nothing is shown to customers until you save it, and you can change anything.
          </p>
        </div>
      </div>
    </section>
  );
}

/** A pre-filled invite as the starting point of the sign-up form. */
function profileFromInvite(inv: ShopInvite, selling: boolean): ShopProfile {
  const offers: Offer[] = [...(inv.repairs ? ['repairs' as const] : []), ...(inv.sales || (selling && !inv.repairs) ? ['sales' as const] : [])];
  return {
    ...EMPTY_PROFILE,
    offers,
    displayName: inv.name,
    serviceCategoryIds: inv.serviceCategoryIds,
    productCategoryIds: inv.productCategoryIds,
    area: inv.area,
    city: inv.city || EMPTY_PROFILE.city,
    phone: inv.phone,
    whatsapp: inv.whatsapp,
  };
}

function KindCards() {
  return (
    <ul className="grid gap-3 sm:grid-cols-3">
      {KINDS.map(({ id, title, text, icon: Icon }) => (
        <li key={id} className="card">
          <p className="flex items-center gap-2 font-bold">
            <Icon className="h-5 w-5 text-brand-blue" aria-hidden="true" /> {title}
          </p>
          <p className="mt-1 text-sm text-ink-muted">{text}</p>
        </li>
      ))}
    </ul>
  );
}

type Roles = { provider: boolean; seller: boolean };

function JoinPage({ uid, roles }: { uid: string; roles: Roles }) {
  const [params, setParams] = useSearchParams();
  // Coming from "Start selling": selling is already picked, so a seller only fills in the basics.
  const selling = params.get('start') === 'sell';
  const [invite] = useState(savedInvite);
  return (
    <div className="space-y-5">
      {selling ? (
        <PageHeader icon={ShoppingBag} title="Open your free shop" subtitle="Two quick steps: your shop details, then your first product." />
      ) : (
        <PageHeader icon={Briefcase} title="List your business" subtitle="Free for the pilot. Customers nearby find you, call you, WhatsApp you and send enquiries." />
      )}
      <ul className="grid gap-3 sm:grid-cols-3">
        {[
          ['Get found', 'Repairs show on Nearby Services. Products show on the Marketplace. Customers search by area, brand and product.'],
          ['Get contacted', 'Customers call, WhatsApp or message you. Every enquiry lands in one inbox, with alerts on your phone.'],
          ['Stay in control', 'Change prices, stock and hours any time, or hide your business when you are closed for a while.'],
        ].map(([title, text]) => (
          <li key={title} className="card">
            <p className="flex items-center gap-2 font-bold">
              <CircleCheck className="h-5 w-5 text-brand-blue" aria-hidden="true" /> {title}
            </p>
            <p className="mt-1 text-sm text-ink-muted">{text}</p>
          </li>
        ))}
      </ul>
      {invite && (
        <p className="flex items-start gap-2 rounded-2xl bg-emerald-50 p-4 text-emerald-900">
          <CircleCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>
            <strong>We've filled in {invite.name}'s details.</strong> Check them below
            {invite.repairs ? ', place your shop on the map' : ''}, then tap save. Next you'll add photos{invite.sales ? ' and prices of what you sell' : ' and your repair prices'}.
          </span>
        </p>
      )}
      <ProfileForm
        initial={invite ? profileFromInvite(invite, selling) : selling ? { ...EMPTY_PROFILE, offers: ['sales'] } : EMPTY_PROFILE}
        isNew
        onSave={async (p: ShopProfile) => {
          await saveBusiness(uid, p, null, roles);
          clearInvite();
          sendWelcomeEmail('business');
          // Next step: add services (repairs) or products (sales).
          setParams({ tab: p.offers.includes('repairs') ? 'services' : 'products', welcome: '1' }, { replace: true });
        }}
      />
    </div>
  );
}

type Tab = 'enquiries' | 'customers' | 'services' | 'products' | 'profile';

function Dashboard({ uid, business: b, roles }: { uid: string; business: MyBusiness; roles: Roles }) {
  const [params, setParams] = useSearchParams();
  const enquiries = useEnquiries(uid, 'received');
  const returning = useReturningSet(uid);
  const fresh = enquiries?.filter((e) => e.status === 'open').length ?? 0;
  const [toggleError, setToggleError] = useState(false);
  const removed = b.moderation && b.moderation !== 'ok';
  const repairs = b.offers.includes('repairs');
  const sales = b.offers.includes('sales');

  const tabs: { id: Tab; label: string; icon: typeof Inbox; count?: number }[] = [
    { id: 'enquiries', label: 'Enquiries', icon: Inbox, count: fresh },
    { id: 'customers', label: 'My customers', icon: Users },
    ...(repairs ? [{ id: 'services' as const, label: 'Services and prices', icon: Wrench }] : []),
    ...(sales ? [{ id: 'products' as const, label: 'Products', icon: Package }] : []),
    { id: 'profile', label: 'Business details', icon: UserRound },
  ];
  const asked = params.get('tab') as Tab | null;
  const tab: Tab = tabs.some((t) => t.id === asked) ? asked! : 'enquiries';
  const where = [repairs && 'Nearby Services', sales && 'the Marketplace'].filter(Boolean).join(' and ');

  return (
    <div className="space-y-4">
      <PageHeader icon={Briefcase} title={b.displayName} subtitle={`Your business on TechMtaani${where ? `: ${where}` : ''}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${b.published && !removed ? 'bg-emerald-400 text-brand-navy' : 'bg-white/15 text-white'}`}>
            {removed ? 'Removed by TechMtaani' : b.published ? 'Live for customers' : 'Hidden from customers'}
          </span>
          {!removed && (
            <button
              type="button"
              className="rounded-full bg-white/10 px-3 py-1 text-sm font-semibold text-white hover:bg-white/20"
              onClick={() => {
                setToggleError(false);
                setPublished(uid, !b.published, b).catch(() => setToggleError(true));
              }}
            >
              {b.published ? 'Hide my business' : 'Show my business'}
            </button>
          )}
          {b.verification === 'verified' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-3 py-1 text-sm font-semibold text-brand-navy">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified
            </span>
          ) : (
            !removed && (
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-sm font-semibold text-white hover:bg-white/20"
                onClick={() => setParams({ tab: 'profile' }, { replace: true })}
              >
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> {b.verification === 'pending' ? 'Verification requested' : 'Get verified'}
              </button>
            )
          )}
          {repairs && (
            <Link to={`/nearby/shop/${uid}`} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-sm font-semibold text-white hover:bg-white/20">
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> {sales ? 'Repair page' : 'See it as a customer'}
            </Link>
          )}
          {sales && (
            <Link to={`/marketplace/seller/${uid}`} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-sm font-semibold text-white hover:bg-white/20">
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> {repairs ? 'Shop page' : 'See it as a customer'}
            </Link>
          )}
        </div>
        {toggleError && <p className="mt-2 text-sm text-brand-yellow">That didn't save. Try again.</p>}
      </PageHeader>

      <div role="tablist" className="-mx-4 flex gap-2 overflow-x-auto px-4">
        {tabs.map(({ id, label, icon: Icon, count }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setParams(id === 'enquiries' ? {} : { tab: id }, { replace: true })}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${tab === id ? 'bg-brand-navy text-white' : 'bg-surface-raised text-brand-navy ring-1 ring-brand-navy/10'}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" /> {label}
            {count ? <span className="rounded-full bg-brand-yellow px-1.5 text-xs text-brand-navy">{count}</span> : null}
          </button>
        ))}
      </div>

      {params.get('welcome') && (tab === 'services' || tab === 'products') && (
        <p className="rounded-2xl bg-emerald-50 p-4 text-emerald-900">
          <strong>Your business is created.</strong>{' '}
          {tab === 'services'
            ? 'Now add the services you offer and a starting price, so customers know what to expect.'
            : 'Now add your first product: a name, a price, then a photo.'}
        </p>
      )}

      {tab === 'enquiries' && (
        <div className="space-y-3">
          {!removed && <ShopLinkCard uid={uid} name={b.displayName} area={b.area} />}
          {!removed && <ShopNumbersCard uid={uid} />}
          <AlertsCard who="shop" />
          {!removed && <InstantRepliesCard uid={uid} />}
          <EnquiryList list={enquiries} side="received" returning={returning} />
          <p className="flex items-start gap-1.5 text-xs text-ink-muted">
            <ListChecks className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Turn on alerts on each phone or computer you use. Customers can also call or WhatsApp you directly.
          </p>
        </div>
      )}
      {tab === 'customers' && <CustomersTab uid={uid} shopName={b.displayName} offers={b.offers} />}
      {tab === 'services' && <ServicesManager uid={uid} shopName={b.displayName} city={b.city} categories={b.serviceCategoryIds} />}
      {tab === 'products' && <ProductsManager uid={uid} business={b} startNew={!!params.get('welcome')} />}
      {tab === 'profile' && (
        <div className="space-y-5">
          {!removed && <VerificationCard uid={uid} business={b} />}
          <ShopPhotos logo={b.photoURL} photos={b.photoUrls} />
          <ProfileForm initial={b} isNew={false} onSave={(p) => saveBusiness(uid, p, b, roles)} />
        </div>
      )}
    </div>
  );
}


/** The verified badge: what it means, and asking TechMtaani for it. */
function VerificationCard({ uid, business: b }: { uid: string; business: MyBusiness }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (b.verification === 'verified')
    return (
      <p className="flex items-start gap-2 rounded-2xl bg-emerald-50 p-4 text-emerald-900">
        <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <span>
          <strong>Your business is verified.</strong> Customers see a Verified badge next to your name.
        </span>
      </p>
    );
  if (b.verification === 'pending')
    return (
      <p className="flex items-start gap-2 rounded-2xl bg-amber-50 p-4 text-amber-900">
        <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <span>
          <strong>Verification requested.</strong> The TechMtaani team will check your details and may call you on your business number. Keep your details below up to date.
        </span>
      </p>
    );
  return (
    <div className="card space-y-3">
      <p className="flex items-center gap-2 font-bold">
        <BadgeCheck className="h-5 w-5 text-brand-blue" aria-hidden="true" /> Get the Verified badge
      </p>
      {b.verification === 'rejected' ? (
        <p className="text-sm text-red-700">
          TechMtaani could not verify your business yet.{b.verificationNote ? ` Reason: ${b.verificationNote}` : ''} Update your details, then ask again.
        </p>
      ) : (
        <p className="text-sm text-ink-muted">
          Customers trust verified businesses more. The TechMtaani team checks your business details and phone number, then adds a Verified badge to your pages.
        </p>
      )}
      <button
        type="button"
        className="btn-primary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(false);
          try {
            await requestVerification(uid, b);
          } catch (err) {
            console.error('request verification', err);
            setError(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? 'Sending…' : b.verification === 'rejected' ? 'Ask again' : 'Ask to be verified'}
      </button>
      {error && <p className="text-sm text-red-700">That didn't send. Try again.</p>}
    </div>
  );
}
