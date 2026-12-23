import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Link2, MessageCircle } from 'lucide-react';
import { sharedAnswerUrl } from '../../../shared/sharedAnswers';
import { startSharing, stopSharing, type Session } from './data';
import type { Strings } from './i18n';

/**
 * Under an answer: make a public link to it, send it on, or take it back. Two steps on
 * purpose, so nobody makes an answer public without reading what others will see.
 */
export function ShareAnswer({ session, t }: { session: Session; t: Strings }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  async function run(action: (id: string) => Promise<void>) {
    setBusy(true);
    setFailed(false);
    setCopied(false);
    try {
      await action(session.id);
    } catch (err) {
      console.error('Could not change sharing', err);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const url = session.shareId ? sharedAnswerUrl(session.shareId) : null;
  const summary = session.result!.summary;
  const short = summary.length > 160 ? `${summary.slice(0, 157).trimEnd()}...` : summary;

  return (
    <section className="card space-y-3">
      <h2 className="flex items-center gap-2 font-bold">
        <Link2 className="h-5 w-5 text-brand-blue" aria-hidden="true" /> {url ? t.shareReady : t.shareTitle}
      </h2>
      <p className="text-sm text-ink-muted">{t.sharePrivacy}</p>
      {url ? (
        <>
          <p className="break-all rounded-xl bg-surface p-3 font-semibold">{url.replace('https://', '')}</p>
          <div className="flex flex-wrap gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(t.shareText.replace('{summary}', short).replace('{link}', url))}`}
              target="_blank"
              rel="noreferrer"
              className="btn-primary bg-emerald-700 hover:bg-emerald-800"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> {t.share}
            </a>
            <button type="button" className="btn-ghost" onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true), () => setFailed(true))}>
              {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              {copied ? t.shareCopied : t.shareCopy}
            </button>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
            <Link to={`/a/${session.shareId}`} className="py-1 text-brand-blue">
              {t.sharePreview}
            </Link>
            <button type="button" className="py-1 text-ink-muted hover:text-red-700" onClick={() => run(stopSharing)} disabled={busy}>
              {t.shareStop}
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="btn-primary" onClick={() => run(startSharing)} disabled={busy}>
          <Link2 className="h-4 w-4" aria-hidden="true" /> {busy ? t.shareMaking : t.shareMake}
        </button>
      )}
      {failed && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {t.shareFailed}
        </p>
      )}
    </section>
  );
}
