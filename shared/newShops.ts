/**
 * "New on TechMtaani" homepage strip: turns public repair (providers) and seller
 * profiles into one list of the newest verified businesses. Pure, so it is unit tested.
 */

export type ShopProfile = {
  id: string;
  kind: 'provider' | 'seller';
  displayName?: string;
  headline?: string;
  offers?: string[];
  photoURL?: string | null;
  photoUrls?: string[];
  verified: boolean;
  seed?: boolean;
  /** Milliseconds; 0 when unknown. */
  createdAt: number;
};

export type NewShop = {
  id: string;
  name: string;
  /** What the business does, in a few words. */
  tagline: string;
  /** Shop photo when there is one, otherwise the logo, otherwise null. */
  image: string | null;
  logo: string | null;
  /** True when the business has a public repair page (the shop link opens it). */
  repairPage: boolean;
  createdAt: number;
};

/** Fewer verified shops than this and the strip stays hidden. */
export const MIN_NEW_SHOPS = 2;
export const MAX_NEW_SHOPS = 8;

/** TechMtaani's own store is not a shop that joined. */
const OWN_STORE_IDS = new Set(['techmall']);

function whatTheyDo(repairs: boolean, sales: boolean): string {
  if (repairs && sales) return 'Repairs and gadget sales';
  if (repairs) return 'Gadget repairs';
  return 'Gadgets and accessories';
}

/**
 * One business can have both a repair profile and a seller profile under the same id.
 * They are merged; the repair profile's words win, since that is the shop link's home page.
 */
export function pickNewShops(profiles: ShopProfile[], max = MAX_NEW_SHOPS): NewShop[] {
  const byId = new Map<string, ShopProfile[]>();
  for (const p of profiles) {
    if (!p.verified || p.seed || OWN_STORE_IDS.has(p.id) || p.id.startsWith('seed-')) continue;
    if (!p.displayName?.trim()) continue;
    byId.set(p.id, [...(byId.get(p.id) ?? []), p]);
  }

  const shops: NewShop[] = [];
  for (const [id, list] of byId) {
    const ordered = [...list].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'provider' ? -1 : 1));
    const main = ordered[0];
    const repairPage = ordered.some((p) => p.kind === 'provider');
    const repairs = repairPage || ordered.some((p) => p.offers?.includes('repairs'));
    const sales = ordered.some((p) => p.kind === 'seller' || p.offers?.includes('sales'));
    const photo = ordered.flatMap((p) => p.photoUrls ?? []).find(Boolean) ?? null;
    const logo = ordered.map((p) => p.photoURL).find(Boolean) ?? null;
    const headline = ordered.map((p) => p.headline?.trim()).find(Boolean);
    const known = ordered.map((p) => p.createdAt).filter((t) => t > 0);
    shops.push({
      id,
      name: main.displayName!.trim(),
      tagline: headline || whatTheyDo(repairs, sales),
      image: photo ?? logo,
      logo,
      repairPage,
      createdAt: known.length ? Math.min(...known) : 0,
    });
  }

  shops.sort((a, b) => b.createdAt - a.createdAt || a.name.localeCompare(b.name));
  return shops.slice(0, max);
}

/** The newest link name each owner has, from shopLinks documents. */
export function newestLinks(links: { slug: string; ownerUid: string; createdAt: number }[]): Map<string, string> {
  const best = new Map<string, { slug: string; createdAt: number }>();
  for (const l of links) {
    const cur = best.get(l.ownerUid);
    if (!cur || l.createdAt > cur.createdAt) best.set(l.ownerUid, l);
  }
  return new Map([...best].map(([uid, l]) => [uid, l.slug]));
}
