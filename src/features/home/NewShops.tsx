import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck } from 'lucide-react';
import { Reveal } from '../../components/ui/Reveal';
import { useNewShops, type NewShopCard } from './newShops';

const NEW_FOR_DAYS = 30;

function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase();
}

function ShopCard({ shop: given, now }: { shop: NewShopCard; now: number }) {
  // A photo or logo that fails to load falls back to the next option, then to initials.
  const [broken, setBroken] = useState<string[]>([]);
  const ok = (url: string | null) => (url && !broken.includes(url) ? url : null);
  const onError = (url: string | null) => () => url && setBroken((b) => [...b, url]);
  const logo = ok(given.logo);
  const shop = { ...given, logo, image: ok(given.image) ?? logo };
  const isNew = shop.createdAt > 0 && now - shop.createdAt < NEW_FOR_DAYS * 86_400_000;
  const photoIsLogo = shop.image !== null && shop.image === shop.logo;
  return (
    <li className="w-[15.5rem] shrink-0 snap-start md:w-auto">
      <Link
        to={shop.href}
        className="tap group flex h-full flex-col overflow-hidden rounded-2xl border border-brand-navy/10 bg-surface-raised hover:border-brand-blue/40"
      >
        <div className="relative aspect-[16/10] bg-brand-navy">
          {shop.image && !photoIsLogo ? (
            <img src={shop.image} alt="" loading="lazy" onError={onError(shop.image)} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              {shop.logo ? (
                <img src={shop.logo} alt="" loading="lazy" onError={onError(shop.logo)} className="h-20 w-20 rounded-2xl object-cover ring-4 ring-white/10" />
              ) : (
                <span className="text-4xl font-bold tracking-tight text-brand-yellow">{initials(shop.name)}</span>
              )}
            </div>
          )}
          {isNew && (
            <span className="absolute left-3 top-3 rounded-full bg-brand-yellow px-2.5 py-0.5 text-xs font-bold text-brand-navy">New</span>
          )}
          {shop.logo && !photoIsLogo && shop.image && (
            <img
              src={shop.logo}
              alt=""
              loading="lazy"
              onError={onError(shop.logo)}
              className="absolute -bottom-5 left-4 h-11 w-11 rounded-xl object-cover ring-2 ring-white"
            />
          )}
        </div>
        <div className={`flex flex-1 flex-col p-4 ${shop.logo && !photoIsLogo && shop.image ? 'pt-7' : ''}`}>
          <span className="flex items-center gap-1.5">
            <span className="truncate font-bold">{shop.name}</span>
            <BadgeCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Verified" />
          </span>
          <span className="mt-1 line-clamp-2 text-sm text-ink-muted">{shop.tagline}</span>
          <span className="mt-auto flex items-center gap-1 pt-3 text-sm font-semibold text-brand-blue">
            Visit shop <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </div>
      </Link>
    </li>
  );
}

/**
 * "New on TechMtaani": a shout-out to the latest verified shops. It stays hidden while
 * loading and when there are too few shops, so the homepage never shows an empty shelf.
 */
export function NewShops() {
  const shops = useNewShops();
  if (!shops || shops.length === 0) return null;
  const now = Date.now();
  return (
    <Reveal as="section" className="space-y-3">
      <div className="flex items-end justify-between gap-3 px-1">
        <div>
          <h2 id="new-shops-title" className="text-xl font-bold tracking-tight sm:text-2xl">New on TechMtaani</h2>
          <p className="mt-0.5 text-sm text-ink-muted">Say karibu to the latest verified shops.</p>
        </div>
        <Link to="/business" className="shrink-0 text-sm font-semibold text-brand-blue">
          Add your shop
        </Link>
      </div>
      <ul
        aria-labelledby="new-shops-title"
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {shops.map((s) => (
          <ShopCard key={s.id} shop={s} now={now} />
        ))}
      </ul>
    </Reveal>
  );
}
