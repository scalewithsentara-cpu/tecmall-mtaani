import { useState, type FormEvent } from 'react';
import { CheckCircle2, EyeOff, MessageCircle, Star } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { averageRating, saveReview, setReviewHidden, useMyReview, useShopReviews, type Review, type ReviewVia } from './data';

export function Stars({ value, size = 'h-4 w-4' }: { value: number; size?: string }) {
  return (
    <span className="inline-flex" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`${size} ${n <= Math.round(value) ? 'fill-brand-yellow text-brand-yellow-600' : 'text-ink-muted/30'}`} aria-hidden="true" />
      ))}
    </span>
  );
}

/** Average stars and count, for the top of a shop page. Nothing when there are no reviews. */
export function RatingSummary({ shopUid }: { shopUid: string }) {
  const { avg, count } = averageRating(useShopReviews(shopUid));
  if (!count) return null;
  return (
    <a href="#reviews" className="inline-flex items-center gap-1.5 text-sm font-semibold">
      <Stars value={avg} /> {avg.toFixed(1)} <span className="font-normal text-ink-muted">({count} {count === 1 ? 'review' : 'reviews'})</span>
    </a>
  );
}

/** Public reviews on a shop page. Only real customers can write one. */
export function ShopReviews({ shopUid }: { shopUid: string }) {
  const reviews = useShopReviews(shopUid);
  const { hasRole } = useAuth();
  const { avg, count } = averageRating(reviews);
  if (!reviews || !count) return null;
  return (
    <section id="reviews" className="card space-y-3" aria-labelledby="reviews-title">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="reviews-title" className="font-bold">
          Customer reviews
        </h2>
        <Stars value={avg} /> <span className="text-sm font-semibold">{avg.toFixed(1)}</span>
        <span className="text-sm text-ink-muted">from {count} {count === 1 ? 'customer' : 'customers'}</span>
      </div>
      <ul className="divide-y divide-brand-navy/5">
        {reviews.slice(0, 20).map((r) => (
          <li key={r.id} className="space-y-1 py-3">
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold">{r.reviewerName}</span>
              <Stars value={r.rating} size="h-3.5 w-3.5" />
              <span className="text-xs text-ink-muted">{r.createdAt?.toDate().toLocaleDateString('en-KE', { month: 'short', year: 'numeric' })}</span>
            </p>
            {r.text && <p className="whitespace-pre-line text-sm">{r.text}</p>}
            {hasRole('admin') && <HideReview review={r} />}
          </li>
        ))}
      </ul>
      <p className="text-xs text-ink-muted">Reviews come from people who contacted or used this business through TechMtaani.</p>
    </section>
  );
}

function HideReview({ review }: { review: Review }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState(false);
  if (!asking)
    return (
      <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 underline" onClick={() => setAsking(true)}>
        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Hide (admin)
      </button>
    );
  return (
    <span className="flex flex-wrap items-center gap-2">
      <input className="input max-w-xs py-1.5 text-sm" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="Why (for the admin history)" />
      <button
        type="button"
        className="rounded-xl bg-red-600 px-3 py-1.5 text-sm font-semibold text-white"
        onClick={() => setReviewHidden(review, true, reason).catch(() => setError(true))}
      >
        Hide review
      </button>
      <button type="button" className="text-sm font-semibold text-ink-muted underline" onClick={() => setAsking(false)}>
        Cancel
      </button>
      {error && <span className="text-sm text-red-700">That didn't save.</span>}
    </span>
  );
}

/**
 * The customer's review of a shop: stars and a sentence, shown on the shop's page with
 * their first name. One per person per shop; writing again updates it.
 */
export function ReviewForm({
  shopUid,
  shopName,
  via,
  defaultName,
  onSaved,
}: {
  shopUid: string;
  shopName: string;
  via: ReviewVia;
  defaultName?: string;
  onSaved?: (rating: number) => void;
}) {
  const { user } = useAuth();
  const mine = useMyReview(shopUid, user?.uid);
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [started, setStarted] = useState(false);

  if (mine === undefined) return null;
  if (mine && !editing)
    return (
      <>
      <section className="card flex flex-wrap items-center gap-2 text-sm">
        <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
        You reviewed {shopName}: <Stars value={mine.rating} size="h-3.5 w-3.5" />
        {mine.hidden && <span className="text-xs text-ink-muted">(hidden by TechMtaani)</span>}
        <button
          type="button"
          className="font-semibold text-brand-blue underline"
          onClick={() => {
            setRating(mine.rating);
            setText(mine.text ?? '');
            setName(mine.reviewerName);
            setStarted(true);
            setEditing(true);
          }}
        >
          Change
        </button>
      </section>
      {mine.rating >= 4 && <RecommendShop shopUid={shopUid} shopName={shopName} />}
      </>
    );

  const shownName = started ? name : (defaultName ?? user?.displayName ?? '');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!rating) return;
    setBusy(true);
    setError(false);
    try {
      await saveReview(shopUid, via, { name: shownName || 'Customer', rating, text });
      setEditing(false);
      onSaved?.(rating);
    } catch (err) {
      console.error('review', err);
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-3">
      <p className="font-semibold">How was {shopName}?</p>
      <div className="flex gap-1" role="group" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} of 5`} aria-pressed={rating === n} onClick={() => setRating(n)} className="p-1">
            <Star className={`h-8 w-8 ${n <= rating ? 'fill-brand-yellow text-brand-yellow-600' : 'text-ink-muted/40'}`} aria-hidden="true" />
          </button>
        ))}
      </div>
      {rating > 0 && (
        <>
          <label className="block space-y-1">
            <span className="text-sm font-semibold">Tell others about it (optional)</span>
            <textarea className="input min-h-20" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder="e.g. Fixed my screen the same day, fair price." />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-semibold">Your first name</span>
            <input
              className="input"
              value={shownName}
              maxLength={60}
              onChange={(e) => {
                setStarted(true);
                setName(e.target.value);
              }}
            />
          </label>
          <p className="text-xs text-ink-muted">Your review and first name show on the shop's page. Your phone number and email never do.</p>
          <button type="submit" className="btn-primary py-2" disabled={busy}>
            {busy ? 'Saving…' : 'Post review'}
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          That didn't save. Try again.
        </p>
      )}
    </form>
  );
}

/** The WhatsApp message a happy customer sends a friend about a shop. */
export function recommendText(shopUid: string, shopName: string, origin = 'https://techmtaani.online'): string {
  return `I recommend ${shopName} for phone and gadget repairs. They sorted me out well. You can see their reviews and contact them on TechMtaani: ${origin}/nearby/shop/${encodeURIComponent(shopUid)}?ref=recommend`;
}

/**
 * After a good review (4 or 5 stars): one tap sends the shop's TechMtaani page to a friend
 * on WhatsApp (?ref=recommend, counted in Admin > Group links).
 */
export function RecommendShop({ shopUid, shopName }: { shopUid: string; shopName: string }) {
  return (
    <section className="card flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm sm:max-w-sm">
        <strong>Happy with {shopName}?</strong> Recommend them to a friend who needs a fundi.
      </p>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(recommendText(shopUid, shopName))}`}
        target="_blank"
        rel="noreferrer"
        className="btn-primary bg-emerald-600 py-2 text-sm hover:bg-emerald-700"
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" /> Recommend this fundi
      </a>
    </section>
  );
}
