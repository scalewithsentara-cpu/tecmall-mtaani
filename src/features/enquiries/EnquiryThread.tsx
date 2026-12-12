import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ClipboardCheck, MessageCircle, Phone, Send, Sparkles, Stethoscope } from 'lucide-react';
import { Spinner } from '../../components/ui/Spinner';
import { formatPhone, telLink, whatsappLink } from '../../../shared/contact';
import { useAuth } from '../auth/AuthProvider';
import { saveEnquiryOutcome, sendMessage, setEnquiryStatus, targetLink, useEnquiry, useMessages, useShopName, type Enquiry } from './data';
import { StatusBadge, when } from './EnquiriesPage';
import { QuickReplies } from './QuickReplies';
import { AlertsCard } from '../../components/ui/AlertsCard';
import { RecordJobForm } from '../customers/RecordJobForm';
import { ReviewForm } from '../customers/Reviews';

/** One conversation between a customer and a shop. Both sides use this page. */
export function EnquiryThread() {
  const { enquiryId } = useParams();
  const { user } = useAuth();
  const enquiry = useEnquiry(enquiryId);
  const messages = useMessages(enquiry ? enquiryId : undefined);
  const shopName = useShopName(enquiry?.recipientUid ?? '');
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  if (enquiry === undefined) return <Spinner label="Loading enquiry" />;
  if (enquiry === null || !user)
    return (
      <div className="card space-y-3">
        <p className="font-semibold">We couldn't open this enquiry.</p>
        <p className="text-sm text-ink-muted">It may belong to another account. Sign in with the account that sent or received it.</p>
        <Link to="/enquiries" className="btn-ghost">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All enquiries
        </Link>
      </div>
    );

  const isShop = user.uid !== enquiry.fromUid;
  const side = isShop ? 'received' : 'sent';
  const other = isShop ? enquiry.fromName || 'Customer' : shopName;

  return (
    <div className="space-y-4">
      <Link to="/enquiries" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-blue">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All enquiries
      </Link>

      <header className="card space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold">{other}</h1>
          <StatusBadge e={enquiry} side={side} />
        </div>
        {enquiry.diagnosticSessionId && (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue-50 px-3 py-1 text-xs font-semibold text-brand-blue">
            <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" /> Came from a Smart Diagnostics check
            {!isShop && (
              <Link to={`/diagnostics/${enquiry.diagnosticSessionId}`} className="underline">
                View
              </Link>
            )}
          </p>
        )}
        {isShop && <CustomerContact e={enquiry} />}
        {enquiry.subject && enquiry.subject !== 'Enquiry' && <p className="text-sm font-medium">{enquiry.subject}</p>}
        {(!isShop || enquiry.target.type === 'listing') && (
          <Link to={targetLink(enquiry.target).to} className="text-sm font-semibold text-brand-blue underline">
            {targetLink(enquiry.target).label}
          </Link>
        )}
      </header>

      <ol className="space-y-2" aria-label="Messages">
        <Bubble mine={!isShop} body={enquiry.message} at={enquiry.createdAt?.toDate()} />
        {messages.map((m) => (
          <Bubble key={m.id} mine={m.auto ? isShop : m.senderUid === user.uid} body={m.body} at={m.createdAt?.toDate()} auto={m.auto} isShop={isShop} />
        ))}
      </ol>
      <div ref={end} />

      <Reply e={enquiry} uid={user.uid} isShop={isShop} />
      {isShop && enquiry.recipientUid === user.uid && <RecordJobCard e={enquiry} uid={user.uid} />}
      <AlertsCard who={isShop ? 'shop' : 'customer'} />
      {!isShop && <OutcomeCard e={enquiry} shopName={shopName} />}
    </div>
  );
}

function CustomerContact({ e }: { e: Enquiry }) {
  if (e.contactPreference === 'in_app' || !e.contactValue)
    return <p className="text-sm text-ink-muted">The customer asked for a reply here on TechMtaani.</p>;
  const n = e.contactValue;
  return (
    <div className="space-y-2">
      <p className="text-sm">
        The customer asked you to reply by <strong>{e.contactPreference === 'whatsapp' ? 'WhatsApp' : 'phone'}</strong> on {formatPhone(n)}.
      </p>
      <div className="flex flex-wrap gap-2">
        <a href={telLink(n)} className="btn-primary py-2 text-sm">
          <Phone className="h-4 w-4" aria-hidden="true" /> Call
        </a>
        <a href={whatsappLink(n, `Hello ${e.fromName || ''}, this is about your TechMtaani enquiry.`)} target="_blank" rel="noreferrer" className="btn-ghost py-2 text-sm text-emerald-700">
          <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
        </a>
      </div>
    </div>
  );
}

function Bubble({ mine, body, at, auto, isShop }: { mine: boolean; body: string; at?: Date; auto?: boolean; isShop?: boolean }) {
  return (
    <li className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${mine ? 'rounded-br-md bg-brand-blue text-white' : 'rounded-bl-md bg-surface-raised ring-1 ring-brand-navy/10'}`}>
        {auto && (
          <p className={`mb-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide ${mine ? 'text-white/80' : 'text-brand-blue'}`}>
            <Sparkles className="h-3 w-3" aria-hidden="true" /> {isShop ? 'Instant reply sent for you' : 'Instant reply · automatic'}
          </p>
        )}
        <p className="whitespace-pre-line break-words">{body}</p>
        <p className={`mt-1 text-right text-[11px] ${mine ? 'text-white/70' : 'text-ink-muted'}`}>{when(at)}</p>
      </div>
    </li>
  );
}

function Reply({ e, uid, isShop }: { e: Enquiry; uid: string; isShop: boolean }) {
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError(false);
    try {
      await sendMessage(e, uid, body);
      setBody('');
    } catch (err) {
      console.error('reply', err);
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  const toggleClosed = async () => {
    try {
      await setEnquiryStatus(e.id, e.status === 'closed' ? 'open' : 'closed');
    } catch (err) {
      console.error('status', err);
      setError(true);
    }
  };

  return (
    <form onSubmit={submit} className="card space-y-2 p-4">
      {isShop && <QuickReplies uid={uid} onPick={(text) => setBody((b) => (b.trim() ? `${b.trim()} ${text}` : text))} />}
      <label className="sr-only" htmlFor="reply">
        Reply
      </label>
      <textarea
        id="reply"
        className="input min-h-20"
        value={body}
        maxLength={4000}
        onChange={(ev) => setBody(ev.target.value)}
        placeholder={isShop ? 'Reply to the customer, e.g. price, time, what to bring' : 'Write a message to the shop'}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="text-sm font-semibold text-ink-muted underline" onClick={toggleClosed}>
          {e.status === 'closed' ? 'Reopen this enquiry' : isShop ? 'Mark as done' : 'Close this enquiry'}
        </button>
        <button type="submit" className="btn-primary py-2" disabled={busy || !body.trim()}>
          <Send className="h-4 w-4" aria-hidden="true" /> {busy ? 'Sending…' : 'Send'}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          That didn't send. Check your connection and try again.
        </p>
      )}
    </form>
  );
}

/** "Did this shop help?" Feeds Successful Assistance Outcomes (data-model.md section 5). */
function OutcomeCard({ e, shopName }: { e: Enquiry; shopName: string }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState(false);
  const o = e.outcome;
  const product = e.target.type === 'listing';
  const save = async (next: { connected?: boolean; resolved?: boolean; rating?: number | null }) => {
    setError(false);
    try {
      await saveEnquiryOutcome(e, { ...o, ...next });
    } catch (err) {
      console.error('outcome', err);
      setError(true);
    }
  };

  // Once the shop has replied here, ask for a public review (it also counts as the rating).
  // Reviews need a real reply, so a throwaway enquiry can't be used to rate a shop.
  const review = shopName
    ? e.shopRepliedAt
      ? <ReviewForm shopUid={e.recipientUid} shopName={shopName} via={{ type: 'enquiry', id: e.id }} defaultName={e.fromName} onSaved={(rating) => save({ rating })} />
      : (o?.connected || e.status !== 'open') && (
          <p className="card text-sm text-ink-muted">
            You can review {shopName} once they reply to you here. If they served you in person, ask them for their TechMtaani review link.
          </p>
        )
    : null;

  if (o?.resolved != null && !editing)
    return (
      <>
      <section className="card flex flex-wrap items-center gap-2 text-sm">
        <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
        {o.resolved ? (product ? 'You said you got what you needed.' : 'You said this shop solved your problem.') : "You said this didn't solve your problem."}
        <button type="button" className="font-semibold text-brand-blue underline" onClick={() => setEditing(true)}>
          Change
        </button>
      </section>
      {review}
      </>
    );

  return (
    <>
    <section className="card space-y-3">
      <div>
        <p className="font-semibold">Did the shop get back to you?</p>
        <div className="mt-2 flex gap-2">
          {[true, false].map((v) => (
            <button key={String(v)} type="button" aria-pressed={o?.connected === v} className={`btn-ghost py-2 ${o?.connected === v ? 'border-brand-blue text-brand-blue' : ''}`} onClick={() => save({ connected: v })}>
              {v ? 'Yes' : 'Not yet'}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="font-semibold">{product ? 'Did you get what you needed?' : 'Did they solve your problem?'}</p>
        <div className="mt-2 flex gap-2">
          {[true, false].map((v) => (
            <button
              key={String(v)}
              type="button"
              aria-pressed={o?.resolved === v}
              className={`btn-ghost py-2 ${o?.resolved === v ? 'border-brand-blue text-brand-blue' : ''}`}
              onClick={async () => {
                await save({ resolved: v, connected: v ? true : o?.connected });
                setEditing(false);
              }}
            >
              {v ? (product ? 'Yes' : 'Yes, fixed') : 'No'}
            </button>
          ))}
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          That didn't save. Try again.
        </p>
      )}
    </section>
    {review}
    </>
  );
}

/** Shop side: turn this enquiry into a recorded job, so the customer joins My customers. */
function RecordJobCard({ e, uid }: { e: Enquiry; uid: string }) {
  const [open, setOpen] = useState(false);
  const shopName = useShopName(uid);
  if (open && shopName)
    return (
      <RecordJobForm
        shopUid={uid}
        shopName={shopName}
        prefill={{
          customerName: e.fromName,
          phone: e.contactPreference === 'phone' || e.contactPreference === 'whatsapp' ? (e.contactValue ?? '') : '',
          customerUid: e.fromUid,
          enquiryId: e.id,
        }}
        onCancel={() => setOpen(false)}
      />
    );
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-brand-blue-50 p-4 text-sm text-brand-navy">
      <ClipboardCheck className="h-5 w-5 shrink-0 text-brand-blue" aria-hidden="true" />
      <p className="min-w-0 flex-1">Did the repair or sale happen? Record it to keep {e.fromName || 'this customer'} in My customers, with warranty and service reminders.</p>
      <button type="button" className="btn-primary py-2 text-sm" onClick={() => setOpen(true)}>
        Record job
      </button>
    </div>
  );
}
