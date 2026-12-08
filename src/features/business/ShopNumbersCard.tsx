import { Eye, MousePointerClick } from 'lucide-react';
import { useShopNumbers } from '../../lib/shopViews';

/** "This week": how many people opened the shop's page and tapped Call or WhatsApp. */
export function ShopNumbersCard({ uid }: { uid: string }) {
  const n = useShopNumbers(uid);
  if (!n) return null;
  const change =
    n.views > n.lastWeekViews ? `Up from ${n.lastWeekViews} last week` : n.views < n.lastWeekViews ? `Down from ${n.lastWeekViews} last week` : null;
  return (
    <section className="card space-y-2" aria-labelledby="shop-numbers">
      <h2 id="shop-numbers" className="font-bold">
        Your shop in the last 7 days
      </h2>
      <div className="grid grid-cols-2 gap-2">
        <p className="rounded-xl bg-brand-yellow/25 p-3">
          <span className="flex items-center gap-1.5 text-2xl font-extrabold">
            <Eye className="h-5 w-5 text-brand-blue" aria-hidden="true" /> {n.views}
          </span>
          <span className="text-sm text-ink-muted">{n.views === 1 ? 'person viewed your shop' : 'people viewed your shop'}</span>
        </p>
        <p className="rounded-xl bg-brand-yellow/25 p-3">
          <span className="flex items-center gap-1.5 text-2xl font-extrabold">
            <MousePointerClick className="h-5 w-5 text-brand-blue" aria-hidden="true" /> {n.taps}
          </span>
          <span className="text-sm text-ink-muted">{n.taps === 1 ? 'tap on Call or WhatsApp' : 'taps on Call or WhatsApp'}</span>
        </p>
      </div>
      <p className="text-xs text-ink-muted">
        {change ? `${change}. ` : ''}Each visitor counts once a day. Your own visits don't count. We email you a summary every Monday.
      </p>
    </section>
  );
}
