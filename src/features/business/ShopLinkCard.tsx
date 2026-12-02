import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Link2, MessageCircle, Pencil } from 'lucide-react';
import { SITE_HOST, SLUG_MAX, isValidSlug, shopLinkUrl, slugify } from '../../../shared/shopLinks';
import { claimShopLink, ensureShopLink, useMyShopLink } from '../nearby/shopLinks';

/**
 * The business's own short link (techmtaani.online/<name>) to print, put on WhatsApp and
 * share with walk-in customers. Made from the business name the first time; the owner can
 * change it, and the old link keeps working.
 */
export function ShopLinkCard({ uid, name, area }: { uid: string; name: string; area: string }) {
  const slug = useMyShopLink(uid);
  const tried = useRef(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (slug !== null || tried.current) return;
    tried.current = true;
    ensureShopLink(uid, name, area).catch((err) => console.error('make shop link', err));
  }, [slug, uid, name, area]);

  if (!slug) return null;
  const url = shopLinkUrl(slug);
  const shown = `${SITE_HOST}/${slug}`;

  async function save() {
    const next = slugify(draft);
    setMessage(null);
    if (next === slug) return setEditing(false);
    if (!isValidSlug(next)) return setMessage('Use 3 to 40 letters or numbers. That name may also be one TechMtaani already uses.');
    setBusy(true);
    try {
      const r = await claimShopLink(uid, next);
      if (r === 'taken') setMessage(`${SITE_HOST}/${next} is already taken. Try another name.`);
      else if (r === 'invalid') setMessage('Use 3 to 40 letters or numbers.');
      else {
        setEditing(false);
        setMessage(`Your link is now ${SITE_HOST}/${next}. Your old link still works.`);
      }
    } catch (err) {
      console.error('change shop link', err);
      setMessage("That didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card space-y-3" aria-labelledby="shop-link">
      <h2 id="shop-link" className="flex items-center gap-2 font-bold">
        <Link2 className="h-5 w-5 text-brand-blue" aria-hidden="true" /> Your shop link
      </h2>
      {editing ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <label className="flex items-center gap-1 rounded-xl ring-1 ring-brand-navy/15 focus-within:ring-brand-blue">
            <span className="pl-3 text-sm text-ink-muted">{SITE_HOST}/</span>
            <input
              className="min-w-0 flex-1 bg-transparent py-2.5 pr-3 outline-none"
              value={draft}
              maxLength={SLUG_MAX}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-label="Your shop link name"
              onChange={(e) => setDraft(e.target.value.toLowerCase())}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Saving…' : 'Save link'}
            </button>
            <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <a href={url} className="block break-all text-lg font-semibold text-brand-blue underline">
            {shown}
          </a>
          <p className="text-sm text-ink-muted">Share it with customers on WhatsApp, on your shop sign or on receipts. It opens your page on TechMtaani.</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                navigator.clipboard
                  ?.writeText(url)
                  .then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  })
                  .catch(() => undefined);
              }}
            >
              {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />} {copied ? 'Copied' : 'Copy link'}
            </button>
            <a
              className="btn-ghost border-emerald-600/30 text-emerald-700 hover:border-emerald-600 hover:text-emerald-800"
              href={`https://wa.me/?text=${encodeURIComponent(`Find ${name} on TechMtaani: ${url}`)}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> Share on WhatsApp
            </a>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setDraft(slug);
                setMessage(null);
                setEditing(true);
              }}
            >
              <Pencil className="h-4 w-4" aria-hidden="true" /> Change
            </button>
          </div>
        </>
      )}
      {message && <p className="text-sm">{message}</p>}
    </section>
  );
}
