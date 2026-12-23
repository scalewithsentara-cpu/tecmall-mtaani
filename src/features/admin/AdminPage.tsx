import { useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BadgeCheck, ChartColumn, EyeOff, History, Link2, Mail, MessageCircle, Phone, Search, ShieldCheck, Store, Users } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Spinner } from '../../components/ui/Spinner';
import { useAuth } from '../auth/AuthProvider';
import { InviteLinkMaker } from './InviteLinkMaker';
import { GroupLinks } from './GroupLinks';
import { AskUsage } from './AskUsage';
import { when } from '../enquiries/EnquiriesPage';
import {
  fromBnakInvite,
  fromEmailInvite,
  fromWhatsAppInvite,
  patchUser,
  saveInvites,
  setBnakMember,
  setBusinessHidden,
  setVerification,
  updateUser,
  useAdminUsers,
  useAllBusinesses,
  useRecentAudit,
  type AdminBusiness,
  type AdminUserRow,
  type AdminUsersState,
  type VerificationStatus,
} from './data';

/**
 * The admin area: review and verify businesses, see everyone with an account, and a log
 * of every admin change. Only admins reach it (route guard), and the Firestore rules
 * check every write for real.
 */
type Tab = 'businesses' | 'people' | 'ask' | 'groups' | 'history';

export function AdminPage() {
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab') as Tab | null;
  const tab: Tab = asked === 'people' || asked === 'ask' || asked === 'groups' || asked === 'history' ? asked : 'businesses';
  const people = useAdminUsers();
  const [overrides, setOverrides] = useState<Record<string, Partial<AdminUserRow>>>({});
  const users = useMemo(() => {
    if (people.state !== 'ready') return undefined;
    return Object.entries(overrides).reduce((list, [uid, change]) => patchUser(list, uid, change), people.users);
  }, [people, overrides]);

  const tabs: { id: Tab; label: string; icon: typeof Store }[] = [
    { id: 'businesses', label: 'Businesses', icon: Store },
    { id: 'people', label: 'People', icon: Users },
    { id: 'ask', label: 'Ask usage', icon: ChartColumn },
    { id: 'groups', label: 'Group links', icon: Link2 },
    { id: 'history', label: 'Admin history', icon: History },
  ];

  return (
    <div className="space-y-4">
      <PageHeader icon={ShieldCheck} title="Admin" subtitle="Verify businesses and look after the people using TechMtaani." />
      <div role="tablist" className="-mx-4 flex gap-2 overflow-x-auto px-4">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setParams(id === 'businesses' ? {} : { tab: id }, { replace: true })}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${tab === id ? 'bg-brand-navy text-white' : 'bg-surface-raised text-brand-navy ring-1 ring-brand-navy/10'}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" /> {label}
          </button>
        ))}
      </div>
      {tab === 'businesses' && <Businesses users={users} people={people} />}
      {tab === 'people' && <People state={people} users={users} onChange={(uid, change) => setOverrides((o) => ({ ...o, [uid]: { ...o[uid], ...change } }))} />}
      {tab === 'ask' && <AskUsage users={users} />}
      {tab === 'groups' && <GroupLinks users={users} />}
      {tab === 'history' && <AuditHistory users={users} />}
    </div>
  );
}

// ------------------------------------------------------------------ shared bits

function Chips<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string; count?: number }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${value === o.id ? 'bg-brand-blue text-white' : 'bg-surface-raised text-brand-navy ring-1 ring-brand-navy/10 hover:ring-brand-blue/40'}`}
        >
          {o.label}
          {o.count != null && <span className={`ml-1.5 ${value === o.id ? 'text-white/80' : 'text-ink-muted'}`}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

function Pill({ tone, children }: { tone: 'green' | 'amber' | 'red' | 'grey' | 'blue'; children: ReactNode }) {
  const style = {
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-800',
    red: 'bg-red-50 text-red-700',
    grey: 'bg-slate-100 text-slate-600',
    blue: 'bg-brand-blue/10 text-brand-blue',
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${style}`}>{children}</span>;
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block">
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
      <input className="input pl-9" type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </label>
  );
}

/** An action that asks "are you sure?" in place, with an optional reason, before it runs. */
function ConfirmAction({
  label,
  confirmLabel,
  danger,
  askReason,
  onConfirm,
}: {
  label: string;
  confirmLabel: string;
  danger?: boolean;
  askReason?: string;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const base = 'rounded-lg px-3 py-1.5 text-sm font-semibold transition disabled:opacity-60';
  if (!open)
    return (
      <button type="button" className={`${base} ${danger ? 'text-red-700 ring-1 ring-red-200 hover:bg-red-50' : 'text-brand-navy ring-1 ring-brand-navy/15 hover:ring-brand-blue'}`} onClick={() => setOpen(true)}>
        {label}
      </button>
    );
  return (
    <div className="w-full space-y-2 rounded-xl bg-surface p-3 ring-1 ring-brand-navy/10">
      {askReason && (
        <label className="block text-sm">
          <span className="text-ink-muted">{askReason}</span>
          <input className="input mt-1 py-2" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          className={`${base} text-white ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-brand-blue hover:bg-brand-blue-600'}`}
          onClick={async () => {
            setBusy(true);
            setError(false);
            try {
              await onConfirm(reason.trim());
              setOpen(false);
              setReason('');
            } catch (err) {
              console.error('admin action', err);
              setError(true);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? 'Saving…' : confirmLabel}
        </button>
        <button type="button" className={`${base} text-ink-muted hover:text-brand-navy`} onClick={() => setOpen(false)} disabled={busy}>
          Cancel
        </button>
      </div>
      {error && <p className="text-sm text-red-700">That didn't save. Check your connection and try again.</p>}
    </div>
  );
}

function QuickAction({ label, onClick, primary }: { label: string; onClick: () => Promise<void>; primary?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        disabled={busy}
        className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition disabled:opacity-60 ${primary ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'text-brand-navy ring-1 ring-brand-navy/15 hover:ring-brand-blue'}`}
        onClick={async () => {
          setBusy(true);
          setError(false);
          try {
            await onClick();
          } catch (err) {
            console.error('admin action', err);
            setError(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? 'Saving…' : label}
      </button>
      {error && <span className="mt-1 text-xs text-red-700">Didn't save. Try again.</span>}
    </span>
  );
}

const fmtDate = (d: Date | string | null) => {
  if (!d) return '';
  const date = typeof d === 'string' ? new Date(d) : d;
  return when(date);
};

// ------------------------------------------------------------------ businesses

type BizFilter = 'waiting' | 'unverified' | 'verified' | 'rejected' | 'hidden' | 'invite' | 'whatsapp' | 'bnak' | 'all';

const VERIFICATION_PILL: Record<VerificationStatus, [string, 'green' | 'amber' | 'red' | 'grey']> = {
  verified: ['Verified', 'green'],
  pending: ['Asked to be verified', 'amber'],
  rejected: ['Not approved', 'red'],
  unverified: ['Not verified', 'grey'],
};

function Businesses({ users, people }: { users: AdminUserRow[] | undefined; people: AdminUsersState & { reload: () => void } }) {
  const all = useAllBusinesses();
  const [filter, setFilter] = useState<BizFilter | null>(null);
  const [search, setSearch] = useState('');
  const [showSamples, setShowSamples] = useState(false);
  const owners = useMemo(() => new Map(users?.map((u) => [u.uid, u]) ?? []), [users]);

  if (all === undefined) return <Spinner label="Loading businesses" />;
  if (all === 'error') return <p className="card text-red-700">Couldn't load businesses. Refresh the page to try again.</p>;

  const real = all.filter((b) => showSamples || !b.sample);
  const samples = all.filter((b) => b.sample).length;
  const matches = (f: BizFilter) => (b: AdminBusiness) =>
    f === 'all'
      ? true
      : f === 'hidden'
        ? b.moderation !== 'ok'
        : f === 'invite'
          ? fromEmailInvite(owners.get(b.id))
          : f === 'whatsapp'
            ? fromWhatsAppInvite(owners.get(b.id))
          : f === 'bnak'
            ? b.bnak || fromBnakInvite(owners.get(b.id))
          : f === 'waiting'
            ? b.verification === 'pending'
            : b.verification === f;
  const counts = (f: BizFilter) => real.filter(matches(f)).length;
  // Open on the queue when there is one.
  const active: BizFilter = filter ?? (counts('waiting') ? 'waiting' : 'unverified');
  const q = search.trim().toLowerCase();
  const list = real
    .filter(matches(active))
    .filter((b) => !q || [b.name, b.area, b.city, b.phone, owners.get(b.id)?.email ?? ''].some((s) => s.toLowerCase().includes(q)))
    .sort((a, b) => (b.requestedAt?.getTime() ?? 0) - (a.requestedAt?.getTime() ?? 0) || (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));

  return (
    <div className="space-y-3">
      <Chips
        value={active}
        onChange={setFilter}
        options={[
          { id: 'waiting', label: 'Waiting for review', count: counts('waiting') },
          { id: 'unverified', label: 'Not verified', count: counts('unverified') },
          { id: 'verified', label: 'Verified', count: counts('verified') },
          { id: 'rejected', label: 'Not approved', count: counts('rejected') },
          { id: 'hidden', label: 'Hidden by admin', count: counts('hidden') },
          { id: 'invite', label: 'From email invite', count: counts('invite') },
          { id: 'whatsapp', label: 'From WhatsApp invite', count: counts('whatsapp') },
          { id: 'bnak', label: 'BNAK', count: counts('bnak') },
          { id: 'all', label: 'All', count: real.length },
        ]}
      />
      <SearchBox value={search} onChange={setSearch} placeholder="Search by name, area, phone or email" />
      {samples > 0 && (
        <label className="flex items-center gap-2 text-sm text-ink-muted">
          <input type="checkbox" checked={showSamples} onChange={(e) => setShowSamples(e.target.checked)} />
          Include the {samples} sample businesses
        </label>
      )}
      {list.length === 0 ? (
        <p className="card text-ink-muted">
          {active === 'waiting'
            ? 'No business is waiting for review right now.'
            : active === 'invite'
              ? 'No shop from the email invites has signed up yet.'
              : active === 'whatsapp'
                ? 'No shop from the WhatsApp invites has signed up yet.'
              : active === 'bnak'
                ? 'No BNAK members yet. Shops that sign up with techmtaani.online/business?ref=bnak show here, and so do shops you mark as BNAK members.'
              : 'No businesses here.'}
        </p>
      ) : (
        <ul className="space-y-3">
          {list.map((b) => (
            <BusinessCard key={b.id} b={b} owner={owners.get(b.id)} />
          ))}
        </ul>
      )}
      <InviteLinkMaker />
      <InviteList people={people} />
    </div>
  );
}

/**
 * The email addresses the shop outreach emails went to. A business whose owner signs up
 * with one of them (or the same company domain) is marked "From email invite", even if
 * they typed the address without the ?ref=email link.
 */
function InviteList({ people }: { people: AdminUsersState & { reload: () => void } }) {
  const saved = people.state === 'ready' ? people.invites : undefined;
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<'saved' | 'error' | null>(null);
  if (!saved) return null;
  const value = text ?? saved.join('\n');

  return (
    <details className="card">
      <summary className="cursor-pointer font-semibold text-brand-navy">
        <Mail className="mr-1.5 inline h-4 w-4 text-brand-blue" aria-hidden="true" />
        Email invite list ({saved.length} {saved.length === 1 ? 'address' : 'addresses'})
      </summary>
      <div className="mt-3 space-y-2">
        <p className="text-sm text-ink-muted">
          Paste the email addresses you invited, one per line. Shops whose owner signs up with one of these addresses, or the same company email
          domain, get the “From email invite” label. Shops that use the link techmtaani.online/business?ref=email get it automatically.
        </p>
        <textarea
          className="input min-h-40 font-mono text-sm"
          value={value}
          onChange={(e) => {
            setText(e.target.value);
            setStatus(null);
          }}
          placeholder="info@shop.co.ke"
        />
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy || text === null}
            className="rounded-lg bg-brand-blue px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-brand-blue-600 disabled:opacity-60"
            onClick={async () => {
              setBusy(true);
              setStatus(null);
              try {
                await saveInvites(value);
                setText(null);
                setStatus('saved');
                people.reload();
              } catch (err) {
                console.error('save invites', err);
                setStatus('error');
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Saving…' : 'Save list'}
          </button>
          {status === 'saved' && <span className="text-sm text-emerald-700">Saved.</span>}
          {status === 'error' && <span className="text-sm text-red-700">That didn't save. Check your connection and try again.</span>}
        </div>
      </div>
    </details>
  );
}

function InvitePill({ u }: { u: AdminUserRow | undefined }) {
  if (fromBnakInvite(u))
    return (
      <span title="Signed up through the BNAK link (?ref=bnak)">
        <Pill tone="blue">From BNAK link</Pill>
      </span>
    );
  if (fromWhatsAppInvite(u))
    return (
      <span title="Signed up through the WhatsApp invite link">
        <Pill tone="green">
          <MessageCircle className="h-3 w-3" aria-hidden="true" /> From WhatsApp invite
        </Pill>
      </span>
    );
  if (!fromEmailInvite(u)) return null;
  const how = u!.source?.business?.startsWith('email') ? 'Signed up through the invite email link' : 'Owner email matches the email invite list';
  return (
    <span title={how}>
      <Pill tone="amber">
        <Mail className="h-3 w-3" aria-hidden="true" /> From email invite
      </Pill>
    </span>
  );
}

function BusinessCard({ b, owner }: { b: AdminBusiness; owner: AdminUserRow | undefined }) {
  const [label, tone] = VERIFICATION_PILL[b.verification];
  const kind = b.repairs && b.sales ? 'Sells and repairs' : b.repairs ? 'Repair shop' : 'Gadget seller';
  const place = [b.area, b.city].filter(Boolean).join(', ');
  const hidden = b.moderation !== 'ok';
  const decide = (status: VerificationStatus, note?: string) => setVerification(b, status, note);

  return (
    <li className="card space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-lg font-bold">
            {b.name}
            {b.verification === 'verified' && <BadgeCheck className="h-5 w-5 text-emerald-600" aria-label="Verified" />}
          </p>
          <p className="text-sm text-ink-muted">
            {kind}
            {place && ` · ${place}`}
            {b.createdAt && ` · joined ${fmtDate(b.createdAt)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Pill tone={tone}>{label}</Pill>
          {hidden && (
            <Pill tone="red">
              <EyeOff className="h-3 w-3" aria-hidden="true" /> Hidden by admin
            </Pill>
          )}
          {!hidden && !b.published && <Pill tone="grey">Owner has hidden it</Pill>}
          {b.sample && <Pill tone="blue">Sample</Pill>}
          {b.bnak && <Pill tone="blue">BNAK member</Pill>}
          <InvitePill u={owner} />
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {b.phone && (
          <a href={`tel:${b.phone}`} className="inline-flex items-center gap-1 text-brand-blue hover:underline">
            <Phone className="h-3.5 w-3.5" aria-hidden="true" /> {b.phone}
          </a>
        )}
        {b.whatsapp && (
          <a href={`https://wa.me/${b.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-blue hover:underline">
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> WhatsApp
          </a>
        )}
        {owner?.email && <span className="text-ink-muted">Owner: {owner.email}</span>}
        {b.repairs && (
          <Link to={`/nearby/shop/${b.id}`} className="text-brand-blue hover:underline">
            Repair page
          </Link>
        )}
        {b.sales && (
          <Link to={`/marketplace/seller/${b.id}`} className="text-brand-blue hover:underline">
            Shop page
          </Link>
        )}
      </div>

      {b.verification === 'pending' && b.requestedAt && <p className="text-sm text-amber-800">Asked to be verified {fmtDate(b.requestedAt)}.</p>}
      {b.verification === 'rejected' && b.reviewNote && <p className="text-sm text-red-700">Reason given: {b.reviewNote}</p>}

      <div className="flex flex-wrap items-start gap-2 border-t border-brand-navy/5 pt-3">
        {b.verification !== 'verified' && <QuickAction primary label="Verify" onClick={() => decide('verified')} />}
        {b.verification !== 'rejected' && b.verification !== 'verified' && (
          <ConfirmAction label="Don't approve" confirmLabel="Don't approve" danger askReason="Reason, shown to the owner (optional)" onConfirm={(r) => decide('rejected', r || undefined)} />
        )}
        {b.verification === 'verified' && (
          <ConfirmAction label="Remove verified badge" confirmLabel="Remove badge" danger askReason="Reason (optional)" onConfirm={(r) => decide('unverified', r || undefined)} />
        )}
        {b.bnak ? (
          <ConfirmAction label="Remove BNAK Member tag" confirmLabel="Remove tag" danger onConfirm={() => setBnakMember(b, false)} />
        ) : (
          <QuickAction label="Mark as BNAK member" onClick={() => setBnakMember(b, true)} />
        )}
        {hidden ? (
          <QuickAction label="Show to customers again" onClick={() => setBusinessHidden(b, false)} />
        ) : (
          <ConfirmAction
            label="Hide from customers"
            confirmLabel="Hide this business"
            danger
            askReason="Why? (optional, kept in the admin history)"
            onConfirm={(r) => setBusinessHidden(b, true, r || undefined)}
          />
        )}
      </div>
    </li>
  );
}

// ------------------------------------------------------------------ people

type PeopleFilter = 'all' | 'business' | 'admins' | 'suspended';

const SIGN_IN_NAMES: Record<string, string> = { password: 'Email', 'google.com': 'Google', phone: 'Phone' };

function People({
  state,
  users,
  onChange,
}: {
  state: AdminUsersState & { reload: () => void };
  users: AdminUserRow[] | undefined;
  onChange: (uid: string, change: Partial<AdminUserRow>) => void;
}) {
  const [filter, setFilter] = useState<PeopleFilter>('all');
  const [search, setSearch] = useState('');

  if (state.state === 'loading' || !users) {
    if (state.state === 'error')
      return (
        <div className="card space-y-2">
          <p className="text-red-700">
            {state.code === 'not_admin' ? 'Your account is not an admin account.' : "Couldn't load the list of people."}
          </p>
          <button type="button" className="btn-ghost" onClick={state.reload}>
            Try again
          </button>
        </div>
      );
    return <Spinner label="Loading people" />;
  }

  const matches = (f: PeopleFilter) => (u: AdminUserRow) =>
    f === 'all' ? true : f === 'business' ? u.business.repairs || u.business.sales : f === 'admins' ? u.roles.includes('admin') : u.status === 'suspended';
  const q = search.trim().toLowerCase();
  const list = users.filter(matches(filter)).filter((u) => !q || [u.name ?? '', u.email ?? '', u.phone ?? '', u.business.name ?? ''].some((s) => s.toLowerCase().includes(q)));

  return (
    <div className="space-y-3">
      <Chips
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'all', label: 'Everyone', count: users.length },
          { id: 'business', label: 'Business owners', count: users.filter(matches('business')).length },
          { id: 'admins', label: 'Admins', count: users.filter(matches('admins')).length },
          { id: 'suspended', label: 'Suspended', count: users.filter(matches('suspended')).length },
        ]}
      />
      <SearchBox value={search} onChange={setSearch} placeholder="Search by name, email, phone or business" />
      {state.state === 'ready' && state.guests > 0 && (
        <p className="text-sm text-ink-muted">
          Plus {state.guests} {state.guests === 1 ? 'guest' : 'guests'} who used TechMtaani without making an account.
        </p>
      )}
      {list.length === 0 ? (
        <p className="card text-ink-muted">Nobody matches.</p>
      ) : (
        <ul className="space-y-3">
          {list.map((u) => (
            <PersonCard key={u.uid} u={u} onChange={(change) => onChange(u.uid, change)} />
          ))}
        </ul>
      )}
    </div>
  );
}

function PersonCard({ u, onChange }: { u: AdminUserRow; onChange: (change: Partial<AdminUserRow>) => void }) {
  const { user } = useAuth();
  const isMe = user?.uid === u.uid;
  const isAdmin = u.roles.includes('admin');
  const suspended = u.status === 'suspended';
  const via = u.signIn.map((s) => SIGN_IN_NAMES[s] ?? s).join(', ');

  const setStatus = async (status: 'active' | 'suspended', reason: string) => {
    await updateUser(u, { status }, status === 'suspended' ? 'user.suspend' : 'user.reactivate', reason || undefined);
    onChange({ status });
  };
  const setAdmin = async (on: boolean) => {
    const roles = on ? [...new Set([...u.roles, 'admin'])] : u.roles.filter((r) => r !== 'admin');
    await updateUser(u, { roles }, on ? 'user.make_admin' : 'user.remove_admin');
    onChange({ roles });
  };

  return (
    <li className="card space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-lg font-bold">
            {u.name || u.email || 'No name'}
            {isMe && <span className="ml-2 text-sm font-normal text-ink-muted">(you)</span>}
          </p>
          <p className="break-all text-sm text-ink-muted">{[u.email, u.phone].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {isAdmin && <Pill tone="blue">Admin</Pill>}
          {u.business.repairs && <Pill tone="grey">Repairs</Pill>}
          {u.business.sales && <Pill tone="grey">Sells</Pill>}
          {suspended && <Pill tone="red">Suspended</Pill>}
          <InvitePill u={u} />
          {u.disabled && <Pill tone="red">Sign-in disabled</Pill>}
        </div>
      </div>
      <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
        {u.business.name && (
          <div className="flex gap-2">
            <dt className="text-ink-muted">Business</dt>
            <dd className="font-medium">{u.business.name}</dd>
          </div>
        )}
        <div className="flex gap-2">
          <dt className="text-ink-muted">Signs in with</dt>
          <dd className="font-medium">
            {via || 'Unknown'}
            {u.email && !u.emailVerified && u.signIn.includes('password') && <span className="text-ink-muted"> (email not confirmed)</span>}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-ink-muted">Joined</dt>
          <dd className="font-medium">{fmtDate(u.createdAt) || 'Unknown'}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-ink-muted">Last active</dt>
          <dd className="font-medium">{fmtDate(u.lastActiveAt) || 'Unknown'}</dd>
        </div>
      </dl>
      {!isMe && u.hasProfile && (
        <div className="flex flex-wrap items-start gap-2 border-t border-brand-navy/5 pt-3">
          {suspended ? (
            <QuickAction label="Reactivate account" onClick={() => setStatus('active', '')} />
          ) : (
            <ConfirmAction
              label="Suspend account"
              confirmLabel="Suspend"
              danger
              askReason="Why? (optional, kept in the admin history). They will no longer be able to post, reply or change their business."
              onConfirm={(r) => setStatus('suspended', r)}
            />
          )}
          {isAdmin ? (
            <ConfirmAction label="Remove admin" confirmLabel="Remove admin access" danger onConfirm={() => setAdmin(false)} />
          ) : (
            <ConfirmAction label="Make admin" confirmLabel="Yes, give full admin access" onConfirm={() => setAdmin(true)} />
          )}
        </div>
      )}
      {!u.hasProfile && <p className="text-xs text-ink-muted">This person hasn't opened TechMtaani since signing up, so there is nothing to change yet.</p>}
    </li>
  );
}

// ------------------------------------------------------------------ history

/** How each logged action reads: words before and after the name of what changed. */
const ACTION_NAMES: Record<string, [string, string]> = {
  'business.verify': ['Verified', ''],
  'business.reject': ['Did not approve', ''],
  'business.unverify': ['Removed the verified badge from', ''],
  'business.suspend': ['Hid', 'from customers'],
  'business.restore': ['Showed', 'to customers again'],
  'user.suspend': ['Suspended', ''],
  'user.reactivate': ['Reactivated', ''],
  'user.make_admin': ['Made', 'an admin'],
  'user.remove_admin': ['Removed admin access from', ''],
  'outreach.invites': ['Updated the email invite list', ''],
};

function AuditHistory({ users }: { users: AdminUserRow[] | undefined }) {
  const log = useRecentAudit();
  const businesses = useAllBusinesses();
  const people = useMemo(() => new Map(users?.map((u) => [u.uid, u.name || u.email || 'someone']) ?? []), [users]);
  const bizNames = useMemo(() => new Map(Array.isArray(businesses) ? businesses.map((b) => [b.id, b.name]) : []), [businesses]);

  if (!log) return <Spinner label="Loading history" />;
  if (!log.length) return <p className="card text-ink-muted">No admin changes yet. Every verification, hide and account change will be listed here.</p>;

  // A business that sells and repairs is logged once per profile; show it once.
  const seen = new Set<string>();
  const rows = log.filter((e) => {
    const [, id] = e.targetPath.split('/');
    const key = `${e.action}|${id}|${e.createdAt?.getTime()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return (
    <ul className="card divide-y divide-brand-navy/5 p-0">
      {rows.map((e) => {
        const [col, id] = e.targetPath.split('/');
        const target = col === 'users' ? people.get(id) : col === 'outreach' ? '' : bizNames.get(id);
        return (
          <li key={e.id} className="px-5 py-3 text-sm">
            <p>
              <span className="font-semibold">{people.get(e.actorUid) ?? 'An admin'}</span> · {(ACTION_NAMES[e.action] ?? [e.action, ''])[0]}{' '}
              <span className="font-semibold">{target ?? e.targetPath}</span> {(ACTION_NAMES[e.action] ?? ['', ''])[1]}
            </p>
            <p className="text-ink-muted">
              {fmtDate(e.createdAt)}
              {e.reason && ` · “${e.reason}”`}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
