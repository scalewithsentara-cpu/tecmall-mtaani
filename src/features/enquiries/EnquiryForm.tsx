import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Send } from 'lucide-react';
import { normalizePhone } from '../../../shared/contact';
import { useAuth } from '../auth/AuthProvider';
import { ensureUserProfile } from '../auth/userProfile';
import { auth } from '../../lib/firebase';
import { AlertsCard } from '../../components/ui/AlertsCard';
import type { DiagnosisContext } from '../nearby/shopData';
import { createEnquiry, type ContactPreference, type EnquiryTarget } from './data';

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

/**
 * "Send an enquiry" to a business, from its shop page or a product page. Works for
 * guests too (anonymous sign-in); the reply shows under Enquiries.
 */
export function EnquiryForm({
  recipientUid,
  recipientName,
  target,
  subject,
  diagnosis = null,
  title = 'Or send an enquiry',
  placeholder = 'e.g. My Samsung A15 screen is cracked. How much and how long?',
  initialMessage = '',
}: {
  recipientUid: string;
  recipientName: string;
  target: EnquiryTarget;
  subject: string;
  diagnosis?: DiagnosisContext | null;
  title?: string;
  placeholder?: string;
  initialMessage?: string;
}) {
  const { user, signInAnonymously } = useAuth();
  const [name, setName] = useState(() => (user && !user.isAnonymous && user.displayName) || rememberedName());
  const [message, setMessage] = useState(initialMessage);
  const [pref, setPref] = useState<ContactPreference>('in_app');
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);

  if (sentId)
    return (
      <div className="rounded-xl bg-emerald-50 p-4 text-emerald-900">
        <p className="font-semibold">Enquiry sent to {recipientName}.</p>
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
    if (!name.trim()) return setProblem('Enter your name so the business knows who is asking.');
    if (!message.trim() && !diagnosis) return setProblem('Tell the business what you need.');
    const contactValue = pref === 'in_app' ? null : normalizePhone(contact);
    if (pref !== 'in_app' && !contactValue) return setProblem('Enter the number they should use, e.g. 0712 345 678.');
    setProblem(null);
    setBusy(true);
    try {
      if (!auth?.currentUser) await signInAnonymously();
      const me = auth!.currentUser!;
      await ensureUserProfile(me);
      const id = await createEnquiry(me, {
        recipientUid,
        target,
        name,
        subject,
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
      <p className="font-semibold">{title}</p>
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
          placeholder={diagnosis ? 'e.g. Can you fix it today? Roughly how much?' : placeholder}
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
          <span className="block text-xs text-ink-muted">Only {recipientName} sees it.</span>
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
