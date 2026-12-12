import { Link, Route, Routes, useSearchParams } from 'react-router-dom';
import { TECHMALL_SELLER_ID } from '../../../shared/catalog';
import { ChevronRight, Inbox, Repeat, Stethoscope } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { InstantRepliesCard } from './InstantReplies';
import { Spinner } from '../../components/ui/Spinner';
import { useAuth } from '../auth/AuthProvider';
import { useEnquiries, useShopName, type Enquiry } from './data';
import { EnquiryThread } from './EnquiryThread';
import { useReturningSet } from '../customers/data';

export function EnquiriesPage() {
  return (
    <Routes>
      <Route index element={<EnquiryLists />} />
      <Route path=":enquiryId" element={<EnquiryThread />} />
    </Routes>
  );
}

type Tab = 'store' | 'received' | 'sent';
const TAB_LABEL: Record<Tab, string> = { store: 'TechMtaani store', received: 'From customers', sent: 'Sent by me' };

function EnquiryLists() {
  const { user, hasRole } = useAuth();
  const [params, setParams] = useSearchParams();
  const isShop = hasRole('provider') || hasRole('seller');
  const isAdmin = hasRole('admin');
  // Admins answer questions about TechMtaani's own products in the "TechMtaani store" tab.
  const tabs: Tab[] = [...(isAdmin ? (['store'] as const) : []), ...(isShop ? (['received'] as const) : []), 'sent'];
  const asked = params.get('tab') as Tab | null;
  const tab: Tab = asked && tabs.includes(asked) ? asked : tabs[0];
  const side = tab === 'sent' ? 'sent' : 'received';
  const list = useEnquiries(tab === 'store' ? TECHMALL_SELLER_ID : user?.uid, side);
  const returning = useReturningSet(isShop && tab === 'received' ? user?.uid : undefined);
  const storeOpen = useEnquiries(isAdmin ? TECHMALL_SELLER_ID : undefined, 'received')?.filter((e) => e.status === 'open').length ?? 0;

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Inbox}
        title="Enquiries"
        subtitle={tabs.length > 1 ? 'Messages from customers, and enquiries you sent.' : 'Your messages with shops and businesses.'}
      />
      {tabs.length > 1 && (
        <div role="tablist" className="inline-flex flex-wrap rounded-xl bg-surface-raised p-1 ring-1 ring-brand-navy/10">
          {tabs.map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setParams(t === tabs[0] ? {} : { tab: t }, { replace: true })}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === t ? 'bg-brand-navy text-white' : 'text-brand-navy'}`}
            >
              {TAB_LABEL[t]}
              {t === 'store' && storeOpen > 0 && (
                <span className="ml-1.5 rounded-full bg-brand-yellow px-1.5 text-xs font-bold text-brand-navy">{storeOpen}</span>
              )}
            </button>
          ))}
        </div>
      )}
      {tab === 'store' && (
        <>
          <p className="text-sm text-ink-muted">Questions about products sold by TechMtaani itself. Any admin can reply for TechMtaani.</p>
          <InstantRepliesCard uid={TECHMALL_SELLER_ID} store />
        </>
      )}
      <EnquiryList list={list} side={side} returning={tab === 'received' ? returning : undefined} />
    </div>
  );
}

export function EnquiryList({ list, side, returning }: { list: Enquiry[] | undefined; side: 'received' | 'sent'; returning?: Set<string> }) {
  if (list === undefined) return <Spinner label="Loading enquiries" />;
  if (list.length === 0)
    return (
      <p className="card text-ink-muted">
        {side === 'received' ? (
          'No customer enquiries yet. They appear here as soon as someone contacts your business.'
        ) : (
          <>
            You haven't contacted a shop yet. <Link to="/nearby" className="font-semibold text-brand-blue underline">Find a professional nearby</Link>.
          </>
        )}
      </p>
    );
  return (
    <ul className="space-y-2">
      {list.map((e) => (
        <li key={e.id}>
          <Row e={e} side={side} returning={returning?.has(e.fromUid)} />
        </li>
      ))}
    </ul>
  );
}

function Row({ e, side, returning }: { e: Enquiry; side: 'received' | 'sent'; returning?: boolean }) {
  const shopName = useShopName(side === 'sent' ? e.recipientUid : '');
  const who = side === 'received' ? e.fromName || 'Customer' : shopName;
  const needsReply = side === 'received' && e.status === 'open';
  return (
    <Link to={`/enquiries/${e.id}`} className="card tap flex items-center gap-3 p-4 transition hover:ring-brand-blue/40">
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{who}</span>
          <StatusBadge e={e} side={side} />
          {returning && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
              <Repeat className="h-3 w-3" aria-hidden="true" /> Returning customer
            </span>
          )}
          {e.diagnosticSessionId && (
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-blue-50 px-2 py-0.5 text-xs font-semibold text-brand-blue">
              <Stethoscope className="h-3 w-3" aria-hidden="true" /> Smart Diagnostics
            </span>
          )}
        </span>
        {e.target.type === 'listing' && e.subject && <span className="mt-0.5 block truncate text-xs font-semibold text-brand-blue">{e.subject}</span>}
        <span className={`mt-0.5 block truncate text-sm ${needsReply ? 'font-medium text-ink' : 'text-ink-muted'}`}>{e.message}</span>
        <span className="block text-xs text-ink-muted">{when(e.lastMessageAt?.toDate())}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-ink-muted" aria-hidden="true" />
    </Link>
  );
}

export function StatusBadge({ e, side }: { e: Enquiry; side: 'received' | 'sent' }) {
  const [text, style] =
    e.status === 'closed'
      ? ['Closed', 'bg-slate-100 text-slate-600']
      : e.status === 'responded'
        ? [side === 'sent' ? 'Shop replied' : 'Replied', 'bg-emerald-50 text-emerald-700']
        : [side === 'received' ? 'New' : 'Waiting for reply', side === 'received' ? 'bg-brand-yellow text-brand-navy' : 'bg-amber-50 text-amber-800'];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${style}`}>{text}</span>;
}

export function when(d: Date | undefined): string {
  if (!d) return '';
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
  return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}
