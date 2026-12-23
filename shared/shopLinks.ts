/**
 * Readable shop links: techmtaani.online/<name> opens a business's page.
 * Each name is a shopLinks/{name} document pointing at the owner (docs/data-model.md 3.16).
 * A name is never reused or removed when a shop picks a new one, so printed and shared
 * links keep working.
 */

/** The public address of the site, used for links that people share. */
export const SITE_URL = 'https://techmtaani.online';
export const SITE_HOST = 'techmtaani.online';

export const SLUG_MIN = 3;
export const SLUG_MAX = 40;

/**
 * Names a shop cannot take, because the site already uses them or they would mislead.
 * firestore.rules keeps the same list (tests/unit/shopLinks.test.ts checks they match).
 */
export const RESERVED_SLUGS = [
  'about', 'account', 'admin', 'api', 'app', 'assets', 'business', 'contact', 'diagnostics',
  'enquiries', 'gadgets', 'help', 'home', 'intelligence', 'login', 'logout', 'marketplace', 'nearby',
  'privacy', 'public', 'register', 'search', 'seller', 'settings', 'shop', 'shops', 'sign-in',
  'sign-up', 'signin', 'signup', 'static', 'support', 'sw', 'techmall', 'techmtaani', 'terms', 'www',
] as const;

const SLUG_RE = /^[a-z0-9][a-z0-9-]*[a-z0-9]$/;

/** Lower-case letters, digits and single dashes inside; 3 to 40 characters; not reserved. */
export function isValidSlug(s: string): boolean {
  return (
    s.length >= SLUG_MIN &&
    s.length <= SLUG_MAX &&
    SLUG_RE.test(s) &&
    !s.includes('--') &&
    !(RESERVED_SLUGS as readonly string[]).includes(s)
  );
}

/**
 * Turns what someone typed into a link name: "Iconic Tech Store" -> "iconictechstore".
 * Spaces and symbols are dropped (dashes the person typed are kept), accents are removed.
 */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9-]+/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/, '');
}

/**
 * Names to try, best first, for a shop that has no link yet:
 * "iconictechstore", then "iconictechstore-ruiru", then "iconictechstore2", "iconictechstore3"...
 */
export function slugCandidates(name: string, area = ''): string[] {
  let base = slugify(name);
  if (!base) return [];
  if (base.length < SLUG_MIN || (RESERVED_SLUGS as readonly string[]).includes(base)) base = `${base}shop`.replace(/^-/, '');
  if (base.length < SLUG_MIN) return [];
  const out = [base];
  const place = slugify(area);
  if (place) out.push(`${base}-${place}`.slice(0, SLUG_MAX));
  for (let i = 2; i <= 9; i++) out.push(`${base.slice(0, SLUG_MAX - 1)}${i}`);
  return [...new Set(out)].filter(isValidSlug);
}

export function shopLinkUrl(slug: string): string {
  return `${SITE_URL}/${slug}`;
}
