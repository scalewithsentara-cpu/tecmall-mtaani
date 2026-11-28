import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CircleCheck, ExternalLink, Inbox, ListChecks, Store, UserRound, Wrench } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Spinner } from '../../components/ui/Spinner';
import { useAuth } from '../auth/AuthProvider';
import { EnquiryList } from '../enquiries/EnquiriesPage';
import { useEnquiries } from '../enquiries/data';
import { ProfileForm } from './ProfileForm';
import { ServicesManager } from './ServicesManager';
import { ShopPhotos } from './ShopPhotos';
import { AlertsCard } from '../../components/ui/AlertsCard';
import { EMPTY_PROFILE, becomeProvider, saveProfile, setPublished, useMyProvider, type ShopProfile } from './myShop';

type Tab = 'enquiries' | 'services' | 'profile';

/**
 * A repair shop's home on TechMtaani: sign up (first visit), then enquiries, services and
 * profile. Signed-in accounts only; guests are sent to sign in first.
 */
export function MyShopPage() {
  const { user, hasRole } = useAuth();
  const shop = useMyProvider(user?.uid);

  if (!user || shop === undefined) return <Spinner label="Loading your shop" />;
  if (shop === null) return <JoinPage uid={user.uid} isProvider={hasRole('provider')} />;
  return <Dashboard uid={user.uid} shop={shop} />;
}

function JoinPage({ uid, isProvider }: { uid: string; isProvider: boolean }) {
  const [, setParams] = useSearchParams();
  return (
    <div className="space-y-5">
      <PageHeader icon={Store} title="List your repair shop" subtitle="Free for the pilot. Customers nearby find you, call you, WhatsApp you and send enquiries." />
      <ul className="grid gap-3 sm:grid-cols-3">
        {[
          ['Get found', 'Show up when people nearby search for a repair, or when Smart Diagnostics says they need a professional.'],
          ['Get contacted', 'Customers call, WhatsApp or message you. Enquiries from a diagnosis arrive with the problem already described.'],
          ['Stay in control', 'Edit your prices and hours any time, or hide your shop when you are closed for a while.'],
        ].map(([title, text]) => (
          <li key={title} className="card">
            <p className="flex items-center gap-2 font-bold">
              <CircleCheck className="h-5 w-5 text-brand-blue" aria-hidden="true" /> {title}
            </p>
            <p className="mt-1 text-sm text-ink-muted">{text}</p>
          </li>
        ))}
      </ul>
      <ProfileForm
        initial={EMPTY_PROFILE}
        isNew
        onSave={async (p: ShopProfile) => {
          if (!isProvider) await becomeProvider(uid);
          await saveProfile(uid, p, true);
          // Next step for a new shop: add services and prices.
          setParams({ tab: 'services', welcome: '1' }, { replace: true });
        }}
      />
    </div>
  );
}

function Dashboard({ uid, shop }: { uid: string; shop: NonNullable<ReturnType<typeof useMyProvider>> }) {
  const [params, setParams] = useSearchParams();
  const enquiries = useEnquiries(uid, 'received');
  const fresh = enquiries?.filter((e) => e.status === 'open').length ?? 0;
  const tab = (params.get('tab') as Tab) || 'enquiries';
  const [toggleError, setToggleError] = useState(false);
  const removed = shop.moderation && shop.moderation !== 'ok';

  const tabs: { id: Tab; label: string; icon: typeof Inbox; count?: number }[] = [
    { id: 'enquiries', label: 'Enquiries', icon: Inbox, count: fresh },
    { id: 'services', label: 'Services and prices', icon: Wrench },
    { id: 'profile', label: 'Shop details', icon: UserRound },
  ];

  return (
    <div className="space-y-4">
      <PageHeader icon={Store} title={shop.displayName} subtitle="Your shop on TechMtaani">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${shop.published && !removed ? 'bg-emerald-400 text-brand-navy' : 'bg-white/15 text-white'}`}>
            {removed ? 'Removed by TechMtaani' : shop.published ? 'Live on Nearby Services' : 'Hidden from customers'}
          </span>
          {!removed && (
            <button
              type="button"
              className="rounded-full bg-white/10 px-3 py-1 text-sm font-semibold text-white hover:bg-white/20"
              onClick={() => {
                setToggleError(false);
                setPublished(uid, !shop.published).catch(() => setToggleError(true));
              }}
            >
              {shop.published ? 'Hide my shop' : 'Show my shop'}
            </button>
          )}
          <Link to={`/nearby/shop/${uid}`} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-sm font-semibold text-white hover:bg-white/20">
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> See it as a customer
          </Link>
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

      {tab === 'enquiries' && (
        <div className="space-y-3">
          <AlertsCard who="shop" />
          <EnquiryList list={enquiries} side="received" />
          <p className="flex items-start gap-1.5 text-xs text-ink-muted">
            <ListChecks className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Turn on alerts on each phone or computer you use. Customers can also call or WhatsApp you directly.
          </p>
        </div>
      )}
      {tab === 'services' && params.get('welcome') && (
        <p className="rounded-2xl bg-emerald-50 p-4 text-emerald-900">
          <strong>Your shop is created.</strong> Now add the services you offer and a starting price, so customers know what to expect.
        </p>
      )}
      {tab === 'services' && <ServicesManager uid={uid} shopName={shop.displayName} city={shop.city} categories={shop.serviceCategoryIds} />}
      {tab === 'profile' && (
        <div className="space-y-5">
          <ShopPhotos logo={shop.photoURL} photos={shop.photoUrls} />
          <ProfileForm initial={shop} isNew={false} onSave={(p) => saveProfile(uid, p, false)} />
        </div>
      )}
    </div>
  );
}
