import { useState } from 'react';
import { Check, Copy, MessageCircle } from 'lucide-react';
import { sharedAnswerUrl } from '../../../shared/sharedAnswers';
import { startSharing, stopSharing, type Session } from './data';
import type { Strings } from './i18n';

/** Under an answer: one switch, off until the person turns it on. On = a public link to send. */
export function ShareAnswer({ session, t }: { session: Session; t: Strings }) {
  const on = Boolean(session.shareId);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  async function toggle() {
    setBusy(true);
    setFailed(false);
    setCopied(false);
    try {
      await (on ? stopSharing : startSharing)(session.id);
    } catch (err) {
      console.error('Could not change sharing', err);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const url = session.shareId ? sharedAnswerUrl(session.shareId) : '';
  const summary = session.result!.summary;
  const short = summary.length > 160 ? `${summary.slice(0, 157).trimEnd()}...` : summary;
  // The switch moves at once; the link follows when the server has made it.
  const shown = busy ? !on : on;

  return (
    <section className="card">
      <button type="button" role="switch" aria-checked={shown} onClick={toggle} disabled={busy} className="flex w-full items-center justify-between gap-4 text-left">
        <span>
          <span className="block font-bold">{t.shareTitle}</span>
          <span className="block text-sm text-ink-muted">{t.sharePrivacy}</span>
        </span>
        <span className={`flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors ${shown ? 'bg-emerald-700' : 'bg-ink-muted/60'}`} aria-hidden="true">
          <span className={`h-6 w-6 rounded-full bg-white transition-transform ${shown ? 'translate-x-6' : ''}`} />
        </span>
      </button>
      {on && !busy && (
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-surface py-1 pl-3 pr-1">
            <a href={url} target="_blank" rel="noreferrer" className="min-w-0 break-all font-semibold text-brand-blue">
              {url.replace('https://', '')}
            </a>
            <button
              type="button"
              aria-label={copied ? t.shareCopied : t.shareCopy}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-lg hover:text-brand-blue"
              onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true), () => setFailed(true))}
            >
              {copied ? <Check className="h-5 w-5 text-emerald-700" aria-hidden="true" /> : <Copy className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(t.shareText.replace('{summary}', short).replace('{link}', url))}`}
            target="_blank"
            rel="noreferrer"
            className="btn-primary w-full bg-emerald-700 hover:bg-emerald-800"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" /> {t.share}
          </a>
        </div>
      )}
      {failed && (
        <p role="alert" className="mt-3 text-sm font-medium text-red-700">
          {t.shareFailed}
        </p>
      )}
    </section>
  );
}
