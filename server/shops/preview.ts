import type { Firestore } from 'firebase-admin/firestore';
import type { SharedAnswer } from '../../shared/sharedAnswers.js';
import { isShareId, sharedAnswerUrl } from '../../shared/sharedAnswers.js';
import { gadgetName } from '../../shared/gadgets.js';
import { SITE_URL, isValidSlug } from '../../shared/shopLinks.js';

/**
 * Link previews for shop pages. WhatsApp, Facebook, Google and other crawlers do not run
 * the app's JavaScript, so vercel.json sends only them to /api/shop-preview, which returns
 * the normal page with the shop's name, area and photo in its meta tags. Answers people
 * shared (/a/<id>) get the gadget and the start of the answer the same way.
 */

export type PreviewTarget = { slug: string } | { providerId: string } | { sellerId: string };

export type ShopMeta = { title: string; description: string; image: string; url: string; type?: string };

export const DEFAULT_IMAGE = `${SITE_URL}/og-home.jpg`;
const SITE_DESCRIPTION =
  'TechMtaani: Fix faster. Buy smarter. Sell easier. Ask anything about your gadget: its health, what a message means, what is wrong or what to check before you buy. Then find a fundi or shop nearby.';

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function isPublic(d: Raw | undefined): d is Raw {
  return Boolean(d && d.published === true && d.moderation?.status === 'ok' && !d.seed);
}

/** The shop's public details for a preview, or null when it is missing, hidden or a sample. */
export async function findShopMeta(target: PreviewTarget, db: Firestore): Promise<ShopMeta | null> {
  let uid: string;
  let url: string;
  let order: ('providers' | 'sellers')[];
  if ('slug' in target) {
    const slug = target.slug.toLowerCase();
    if (!isValidSlug(slug)) return null;
    const link = await db.doc(`shopLinks/${slug}`).get();
    if (!link.exists) return null;
    uid = link.get('ownerUid');
    url = `${SITE_URL}/${slug}`;
    order = ['providers', 'sellers'];
  } else if ('providerId' in target) {
    uid = target.providerId;
    url = `${SITE_URL}/nearby/shop/${encodeURIComponent(uid)}`;
    order = ['providers'];
  } else {
    uid = target.sellerId;
    url = `${SITE_URL}/marketplace/seller/${encodeURIComponent(uid)}`;
    order = ['sellers'];
  }
  if (!uid || uid.includes('/')) return null;

  for (const col of order) {
    const d = (await db.doc(`${col}/${uid}`).get()).data();
    if (!isPublic(d)) continue;
    const place = [d.location?.area, d.location?.city].filter(Boolean).join(', ');
    const what = String(d.headline || d.bio || (col === 'providers' ? 'Repairs' : 'Gadgets')).trim();
    const image = (Array.isArray(d.photoUrls) && d.photoUrls[0]) || d.photoURL || DEFAULT_IMAGE;
    return {
      title: `${d.displayName}${d.verification?.status === 'verified' ? ' ✓' : ''} · TechMtaani`,
      description: clip(`${what}${place ? `. ${place}` : ''}. Call, WhatsApp or send an enquiry on TechMtaani.`, 200),
      image: String(image),
      url,
    };
  }
  return null;
}

/** A shared answer's preview, or null when it is not shared (any more). */
export async function findAnswerMeta(shareId: string, db: Firestore): Promise<ShopMeta | null> {
  if (!isShareId(shareId)) return null;
  const a = (await db.doc(`sharedAnswers/${shareId}`).get()).data() as SharedAnswer | undefined;
  if (!a) return null;
  const name = gadgetName(a.device);
  const answer = a.locale === 'sw-KE' ? 'Jibu kutoka TechMtaani' : 'Answer from TechMtaani';
  return {
    title: name ? `${name} · ${answer}` : answer,
    description: clip(a.result.summary, 200),
    image: DEFAULT_IMAGE,
    url: sharedAnswerUrl(shareId),
    type: 'article',
  };
}

function clip(s: string, n: number) {
  return s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`;
}

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** The page's head tags for a shop, or the site's own when meta is null. */
export function metaTags(meta: ShopMeta | null): string {
  const m = meta ?? { title: 'TechMtaani · Fix faster. Buy smarter. Sell easier.', description: SITE_DESCRIPTION, image: DEFAULT_IMAGE, url: SITE_URL };
  return [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" />`,
    `<link rel="canonical" href="${esc(m.url)}" />`,
    `<meta property="og:type" content="${meta ? (meta.type ?? 'business.business') : 'website'}" />`,
    `<meta property="og:site_name" content="TechMtaani" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.description)}" />`,
    `<meta property="og:image" content="${esc(m.image)}" />`,
    `<meta property="og:url" content="${esc(m.url)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join('\n    ');
}

/** Puts the tags into the app's index.html, replacing its own title and description. */
export function injectMeta(indexHtml: string, meta: ShopMeta | null): string {
  return indexHtml
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta\s+name="description"[^>]*>\s*/i, '')
    .replace(/<meta\s+property="og:[^>]*>\s*/gi, '')
    .replace(/<meta\s+name="twitter:[^>]*>\s*/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>\s*/i, '')
    .replace(/<\/head>/i, `  ${metaTags(meta)}\n  </head>`);
}
