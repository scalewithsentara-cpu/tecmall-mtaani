import { useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { ChevronDown, Sparkles } from 'lucide-react';
import { db } from '../../lib/firebase';
import { AUTO_REPLY_DEFAULTS, FAQ_MAX, readAutoReplySettings, type AutoReplySettings } from '../../../shared/autoReply';

const FAQ_EXAMPLE = `Delivery: we deliver within Ruiru for KES 200, pay on delivery.
Screen repairs usually take 1 to 2 hours.
Warranty: 3 months on repairs.`;

function useSettings(uid: string) {
  const [settings, setSettings] = useState<AutoReplySettings | null>(null);
  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      doc(db, 'providers', uid, 'private', 'autoReply'),
      (snap) => setSettings(readAutoReplySettings(snap.data())),
      () => setSettings(AUTO_REPLY_DEFAULTS),
    );
  }, [uid]);
  const save = async (next: AutoReplySettings) => {
    if (!db) return;
    await setDoc(doc(db, 'providers', uid, 'private', 'autoReply'), { ...next, faq: next.faq.slice(0, FAQ_MAX), updatedAt: serverTimestamp() });
  };
  return { settings, save };
}

function Switch({ on, label, onChange, disabled }: { on: boolean; label: string; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-40 ${on ? 'bg-emerald-600' : 'bg-brand-navy/25'}`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
    </button>
  );
}

/**
 * Settings for instant replies (shared/autoReply.ts): customers get an answer within
 * seconds of their first message, and the business still replies personally.
 */
export function InstantRepliesCard({ uid, store = false }: { uid: string; store?: boolean }) {
  const { settings, save } = useSettings(uid);
  const [open, setOpen] = useState(false);
  const [faq, setFaq] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  if (!settings) return null;

  const who = store ? 'TechMtaani' : 'your business';
  const update = (patch: Partial<AutoReplySettings>) => {
    setState('saving');
    save({ ...settings, ...patch })
      .then(() => setState('saved'))
      .catch(() => setState('error'));
  };
  const faqText = faq ?? settings.faq;

  return (
    <div className="card space-y-3">
      <div className="flex items-start gap-3">
        <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-brand-blue" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Instant replies {settings.enabled ? <span className="text-emerald-700">· On</span> : <span className="text-ink-muted">· Off</span>}</p>
          <p className="text-sm text-ink-muted">
            Customers get an answer within seconds of their first message, marked as automatic. It only uses what {who} has published, never makes up prices or
            promises, and tells them you'll reply personally.
          </p>
        </div>
        <Switch on={settings.enabled} label="Instant replies" onChange={(v) => update({ enabled: v })} disabled={state === 'saving'} />
      </div>

      <button type="button" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-blue" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" /> {open ? 'Hide settings' : 'Settings'}
      </button>

      {open && (
        <div className="space-y-4 border-t border-brand-navy/10 pt-3">
          <label className="flex items-start justify-between gap-3">
            <span className="text-sm">
              <span className="font-semibold">Answer the question with AI</span>
              <br />
              <span className="text-ink-muted">Reads the customer's question and answers from your products, services, hours and the notes below. Off: a short thank-you note with your hours and price.</span>
            </span>
            <Switch on={settings.ai} label="Answer with AI" onChange={(v) => update({ ai: v })} disabled={!settings.enabled || state === 'saving'} />
          </label>
          <label className="flex items-start justify-between gap-3">
            <span className="text-sm">
              <span className="font-semibold">Mention my prices</span>
              <br />
              <span className="text-ink-muted">Only prices already shown on TechMtaani or written below.</span>
            </span>
            <Switch on={settings.prices} label="Mention my prices" onChange={(v) => update({ prices: v })} disabled={!settings.enabled || state === 'saving'} />
          </label>
          <div className="space-y-1.5">
            <label htmlFor={`faq-${uid}`} className="text-sm font-semibold">
              Answers to common questions <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            <textarea
              id={`faq-${uid}`}
              className="input min-h-28 w-full text-sm"
              maxLength={FAQ_MAX}
              placeholder={FAQ_EXAMPLE}
              value={faqText}
              onChange={(e) => {
                setFaq(e.target.value);
                setState('idle');
              }}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-ink-muted">
                Delivery, warranty, repair times, payment. {faqText.length}/{FAQ_MAX}
              </span>
              <button type="button" className="btn-primary py-2 text-sm" disabled={faq === null || faq === settings.faq || state === 'saving'} onClick={() => update({ faq: faqText })}>
                Save answers
              </button>
            </div>
          </div>
        </div>
      )}
      {state === 'saved' && <p className="text-sm font-medium text-emerald-700">Saved.</p>}
      {state === 'error' && <p className="text-sm font-medium text-red-700">That didn't save. Try again.</p>}
    </div>
  );
}
