/**
 * Pre-filled shop invites. TechMtaani sends an interested shop a link like
 * techmtaani.online/business?ref=whatsapp&shop=<code>, where <code> carries the details we
 * already know from the shop's own public listing (name, phone, area, what it does). The
 * sign-up form opens with them filled in, so the owner only checks them, signs in and saves.
 *
 * Nothing is stored on our side until the owner saves the form themselves: the details
 * live only in the link we send to that shop. Shared by the app, the admin link maker
 * and tests. Pure functions.
 */
import { PRODUCT_CATEGORIES, type ProductCategoryId } from './catalog.js';
import { SERVICE_CATEGORIES, type ServiceCategoryId } from './diagnostics.js';
import { normalizePhone } from './contact.js';

export type ShopInvite = {
  name: string;
  /** +2547XXXXXXXX, or '' when we don't know it. */
  phone: string;
  /** Only when it differs from phone. */
  whatsapp: string;
  area: string;
  city: string;
  repairs: boolean;
  sales: boolean;
  serviceCategoryIds: ServiceCategoryId[];
  productCategoryIds: ProductCategoryId[];
};

/** What goes in the link: short keys keep it short enough for a WhatsApp message. */
type Packed = { n: string; p?: string; w?: string; a?: string; c?: string; o?: string; s?: string[]; k?: string[] };

const SERVICE_IDS = new Set<string>(SERVICE_CATEGORIES);
const PRODUCT_IDS = new Set<string>(PRODUCT_CATEGORIES.map((c) => c.id));

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function toBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): string {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0)));
}

/** Cleans an invite: trims text, checks phone numbers and category ids. Null if unusable. */
export function cleanInvite(raw: Partial<ShopInvite>): ShopInvite | null {
  const name = text(raw.name, 80);
  if (!name) return null;
  const phone = normalizePhone(text(raw.phone, 30)) ?? '';
  const wa = normalizePhone(text(raw.whatsapp, 30)) ?? '';
  const serviceCategoryIds = [...new Set(raw.serviceCategoryIds ?? [])].filter((id) => SERVICE_IDS.has(id)) as ServiceCategoryId[];
  const productCategoryIds = [...new Set(raw.productCategoryIds ?? [])].filter((id) => PRODUCT_IDS.has(id)) as ProductCategoryId[];
  return {
    name,
    phone,
    whatsapp: wa && wa !== phone ? wa : '',
    area: text(raw.area, 80),
    city: text(raw.city, 60),
    repairs: Boolean(raw.repairs) || serviceCategoryIds.length > 0,
    sales: Boolean(raw.sales) || productCategoryIds.length > 0,
    serviceCategoryIds,
    productCategoryIds,
  };
}

/** Turns an invite into the short code that goes after ?shop= in the link. */
export function encodeInvite(raw: Partial<ShopInvite>): string | null {
  const inv = cleanInvite(raw);
  if (!inv) return null;
  const packed: Packed = { n: inv.name };
  if (inv.phone) packed.p = inv.phone.replace(/^\+254/, '0');
  if (inv.whatsapp) packed.w = inv.whatsapp.replace(/^\+254/, '0');
  if (inv.area) packed.a = inv.area;
  if (inv.city) packed.c = inv.city;
  const o = `${inv.repairs ? 'r' : ''}${inv.sales ? 's' : ''}`;
  if (o) packed.o = o;
  if (inv.serviceCategoryIds.length) packed.s = inv.serviceCategoryIds;
  if (inv.productCategoryIds.length) packed.k = inv.productCategoryIds;
  return toBase64Url(JSON.stringify(packed));
}

/** Reads a ?shop= code back. Returns null for anything that isn't a valid invite. */
export function decodeInvite(code: string | null | undefined): ShopInvite | null {
  if (!code || code.length > 1500 || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  try {
    const p = JSON.parse(fromBase64Url(code)) as Packed;
    if (!p || typeof p !== 'object') return null;
    const o = typeof p.o === 'string' ? p.o : '';
    return cleanInvite({
      name: p.n,
      phone: p.p,
      whatsapp: p.w,
      area: p.a,
      city: p.c,
      repairs: o.includes('r'),
      sales: o.includes('s'),
      serviceCategoryIds: (Array.isArray(p.s) ? p.s : []) as ServiceCategoryId[],
      productCategoryIds: (Array.isArray(p.k) ? p.k : []) as ProductCategoryId[],
    });
  } catch {
    return null;
  }
}

/** The full link to send a shop. ref says which outreach channel it came from. */
export function inviteLink(raw: Partial<ShopInvite>, ref = 'whatsapp', origin = 'https://techmtaani.online'): string | null {
  const code = encodeInvite(raw);
  if (!code) return null;
  const sell = raw.sales && !raw.repairs ? '&start=sell' : '';
  return `${origin}/business?ref=${encodeURIComponent(ref)}${sell}&shop=${code}`;
}
