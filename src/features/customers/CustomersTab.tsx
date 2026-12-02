import { useMemo, useState } from 'react';
import { BellOff, Bookmark, CalendarClock, Check, MessageCircle, Phone, Plus, Repeat, Search, Star, Users } from 'lucide-react';
import { Spinner } from '../../components/ui/Spinner';
import { formatPhone, telLink, whatsappLink } from '../../../shared/contact';
import { FOLLOW_UP_LABEL, dueFollowUps, followUpMessage, shortDate, type FollowUpKind } from '../../../shared/followUps';
import { formatKes } from '../../../shared/catalog';
import { DeleteButton } from '../nearby/ServicesManager';
import {
  averageRating,
  deleteJob,
  markFollowedUp,
  reviewLink,
  setCustomerOptedOut,
  useSavedByCount,
  useShopCustomers,
  useShopJobs,
  useShopReviews,
  type Customer,
  type Job,
} from './data';
import { RecordJobForm, type JobPrefill } from './RecordJobForm';

const ms = (t: { toMillis(): number } | null | undefined) => t?.toMillis() ?? null;

/**
 * Business Hub → My customers: who the shop has served, who to get back to today (with a
 * ready-written WhatsApp message), and whether customers come back.
 */
export function CustomersTab({ uid, shopName, offers }: { uid: string; shopName: string; offers: string[] }) {
  const customers = useShopCustomers(uid);
  const jobs = useShopJobs(uid);
  const reviews = useShopReviews(uid);
  const savedBy = useSavedByCount(uid);
  const [form, setForm] = useState<JobPrefill | null>(null);
  const [search, setSearch] = useState('');

  const byId = useMemo(() => new Map((customers ?? []).map((c) => [c.id, c])), [customers]);
  const due = useMemo(() => {
    const now = Date.now();
    const list: { job: Job; kind: FollowUpKind; customer?: Customer }[] = [];
    for (const job of jobs ?? []) {
      const customer = byId.get(job.customerId);
      if (customer?.optedOut) continue;
      for (const kind of dueFollowUps({ createdAt: ms(job.createdAt), warrantyEndsAt: ms(job.warrantyEndsAt), checkAt: ms(job.checkAt), followedUp: job.followedUp, remindersOff: job.remindersOff }, now))
        list.push({ job, kind, customer });
    }
    return list;
  }, [jobs, byId]);

  if (customers === undefined || jobs === undefined) return <Spinner label="Loading your customers" />;

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const cameBack = customers.filter((c) => c.visits >= 2).length;
  const newThisMonth = customers.filter((c) => (ms(c.createdAt) ?? 0) >= monthStart.getTime()).length;
  const { avg, count } = averageRating(reviews);
  const q = search.trim().toLowerCase();
  const shown = q ? customers.filter((c) => c.name.toLowerCase().includes(q) || (c.phone ?? '').includes(q.replace(/\D/g, '').replace(/^0/, '') || '~') || (c.lastDevice ?? '').toLowerCase().includes(q)) : customers;

  return (
    <div className="space-y-4">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat icon={Users} label="Customers" value={String(customers.length)} note={newThisMonth ? `${newThisMonth} new this month` : undefined} />
        <Stat icon={Repeat} label="Came back" value={String(cameBack)} note={customers.length ? `${Math.round((cameBack / customers.length) * 100)}% of customers` : undefined} />
        <Stat icon={Star} label="Rating" value={count ? avg.toFixed(1) : 'None yet'} note={count ? `${count} ${count === 1 ? 'review' : 'reviews'}` : 'Ask happy customers'} />
        <Stat icon={Bookmark} label="Saved your shop" value={String(savedBy ?? 0)} note="on TechMtaani" />
      </ul>

      {form ? (
        <RecordJobForm key={form.customerId ?? 'new'} shopUid={uid} shopName={shopName} offers={offers} prefill={form} onCancel={() => setForm(null)} onDone={() => setTimeout(() => setForm(null), 2500)} />
      ) : (
        <button type="button" className="btn-primary w-full sm:w-auto" onClick={() => setForm({})}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Record a job or sale
        </button>
      )}

      <section className="card space-y-3" aria-labelledby="today">
        <h2 id="today" className="flex items-center gap-2 font-bold">
          <CalendarClock className="h-5 w-5 text-brand-blue" aria-hidden="true" /> Follow up today
          {due.length > 0 && <span className="rounded-full bg-brand-yellow px-2 text-xs text-brand-navy">{due.length}</span>}
        </h2>
        {due.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Nothing to do today. When you record a job, TechMtaani lists here who to thank the next day, whose warranty is ending, and whose check is due.
          </p>
        ) : (
          <ul className="divide-y divide-brand-navy/5">
            {due.map(({ job, kind, customer }) => (
              <FollowUpRow key={`${job.id}-${kind}`} job={job} kind={kind} customer={customer} shopName={shopName} />
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2" aria-labelledby="list">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="list" className="font-bold">
            Your customers
          </h2>
          {customers.length > 5 && (
            <label className="relative">
              <span className="sr-only">Search customers</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
              <input className="input py-2 pl-9 text-sm" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, phone or device" />
            </label>
          )}
        </div>
        {customers.length === 0 ? (
          <p className="card text-sm text-ink-muted">
            No customers yet. Record each repair or sale, including walk-in customers, and they appear here. Customers who leave their number get a thank-you, warranty and service reminders, so they come back to you.
          </p>
        ) : (
          <ul className="space-y-2">
            {shown.map((c) => (
              <CustomerRow
                key={c.id}
                customer={c}
                jobs={jobs.filter((j) => j.customerId === c.id)}
                onRecord={() => setForm({ customerId: c.id, customerName: c.name, phone: c.phone ?? '', consent: c.consent, customerUid: c.customerUid, enquiryId: c.enquiryId })}
              />
            ))}
          </ul>
        )}
      </section>
      <p className="text-xs text-ink-muted">Only your business can see this list. Respect customers who ask you to stop messaging them.</p>
    </div>
  );
}

function Stat({ icon: Icon, label, value, note }: { icon: typeof Users; label: string; value: string; note?: string }) {
  return (
    <li className="card p-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
      </p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {note && <p className="text-xs text-ink-muted">{note}</p>}
    </li>
  );
}

function FollowUpRow({ job, kind, customer, shopName }: { job: Job; kind: FollowUpKind; customer?: Customer; shopName: string }) {
  const [error, setError] = useState(false);
  const phone = customer?.phone ?? null;
  const text = followUpMessage(kind, {
    customerName: job.customerName,
    shopName,
    device: job.device,
    warrantyEndsAt: ms(job.warrantyEndsAt),
    checkNote: job.checkNote,
    reviewLink: reviewLink(job),
  });
  const done = () => markFollowedUp(job, kind).catch(() => setError(true));
  return (
    <li className="space-y-2 py-3">
      <p className="text-sm">
        <span className="font-semibold">{job.customerName}</span> · {job.device}
        <span className="block text-xs font-semibold text-brand-blue">
          {FOLLOW_UP_LABEL[kind]}
          {kind === 'warranty' && job.warrantyEndsAt ? ` (${shortDate(job.warrantyEndsAt.toMillis())})` : ''}
          {kind === 'check' && job.checkNote ? `: ${job.checkNote}` : ''}
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        {phone ? (
          <>
            <a href={whatsappLink(phone, text)} target="_blank" rel="noreferrer" onClick={done} className="btn-primary bg-emerald-600 py-2 text-sm hover:bg-emerald-700">
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> Send WhatsApp
            </a>
            <a href={telLink(phone)} className="btn-ghost py-2 text-sm">
              <Phone className="h-4 w-4" aria-hidden="true" /> Call
            </a>
          </>
        ) : job.customerUid ? (
          <p className="text-xs text-ink-muted">This customer has a TechMtaani account and gets a reminder on their phone.</p>
        ) : (
          <p className="text-xs text-ink-muted">No phone number saved for this customer.</p>
        )}
        <button type="button" className="btn-ghost py-2 text-sm" onClick={done}>
          <Check className="h-4 w-4" aria-hidden="true" /> {phone ? 'Done' : 'OK'}
        </button>
      </div>
      {error && <p className="text-xs text-red-700">That didn't save. Try again.</p>}
    </li>
  );
}

function CustomerRow({ customer: c, jobs, onRecord }: { customer: Customer; jobs: Job[]; onRecord: () => void }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  return (
    <li className="card space-y-2 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{c.name}</span>
            {c.visits >= 2 && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">Came back · {c.visits} visits</span>}
            {c.source === 'enquiry' && <span className="rounded-full bg-brand-blue-50 px-2 py-0.5 text-xs font-semibold text-brand-blue">From TechMtaani</span>}
            {c.optedOut && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                <BellOff className="h-3 w-3" aria-hidden="true" /> No messages
              </span>
            )}
          </span>
          <span className="block text-sm text-ink-muted">
            {[c.phone && formatPhone(c.phone), c.lastDevice, c.lastVisitAt && `last visit ${c.lastVisitAt.toDate().toLocaleDateString('en-KE', { day: 'numeric', month: 'short' })}`].filter(Boolean).join(' · ')}
          </span>
        </button>
        <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={onRecord}>
          <Plus className="h-4 w-4" aria-hidden="true" /> New visit
        </button>
      </div>
      {open && (
        <div className="space-y-2 border-t border-brand-navy/5 pt-2">
          <ul className="space-y-1.5">
            {jobs.map((j) => (
              <li key={j.id} className="flex items-start justify-between gap-2 text-sm">
                <span>
                  <span className="font-medium">{j.kind === 'sale' ? 'Sold' : 'Repaired'} {j.device}</span>
                  {j.work && <span className="text-ink-muted">: {j.work}</span>}
                  <span className="block text-xs text-ink-muted">
                    {[
                      j.createdAt?.toDate().toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' }),
                      j.price != null && formatKes(j.price),
                      j.warrantyEndsAt && `warranty to ${shortDate(j.warrantyEndsAt.toMillis())}`,
                      j.checkAt && `check ${shortDate(j.checkAt.toMillis())}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                <DeleteButton title={j.device} onConfirm={() => deleteJob(j.id).catch(() => setError(true))} />
              </li>
            ))}
          </ul>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 accent-brand-blue"
              checked={c.optedOut}
              onChange={(e) => setCustomerOptedOut(c, e.target.checked).catch(() => setError(true))}
            />
            This customer asked me to stop messaging them
          </label>
          {error && <p className="text-xs text-red-700">That didn't save. Try again.</p>}
        </div>
      )}
    </li>
  );
}
