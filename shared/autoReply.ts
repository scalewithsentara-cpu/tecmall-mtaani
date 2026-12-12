/**
 * Instant replies to enquiries (docs/data-model.md 3.8.1). Within seconds of a customer's
 * first message, TechMtaani answers in the chat on the business's behalf, clearly marked as
 * automatic. It only repeats what the business has already published (hours, listed prices,
 * services, its own FAQ) and always says the business will follow up personally. It never
 * invents a price, stock, delivery or a promise.
 *
 * Shared by the server (which writes the reply) and the app (settings and the label).
 */

/** What the business controls. Stored at providers/{uid}/private/autoReply. */
export type AutoReplySettings = {
  /** Send an instant reply at all. */
  enabled: boolean;
  /** Let AI answer the actual question from the business's own info. Off = the instant note only. */
  ai: boolean;
  /** Allow prices already shown on TechMtaani to be mentioned. */
  prices: boolean;
  /** The business's own answers to common questions, in its words. */
  faq: string;
};

export const AUTO_REPLY_DEFAULTS: AutoReplySettings = { enabled: true, ai: true, prices: true, faq: '' };
export const FAQ_MAX = 1500;

export function readAutoReplySettings(data: Record<string, unknown> | undefined | null): AutoReplySettings {
  const d = data ?? {};
  return {
    enabled: typeof d.enabled === 'boolean' ? d.enabled : AUTO_REPLY_DEFAULTS.enabled,
    ai: typeof d.ai === 'boolean' ? d.ai : AUTO_REPLY_DEFAULTS.ai,
    prices: typeof d.prices === 'boolean' ? d.prices : AUTO_REPLY_DEFAULTS.prices,
    faq: typeof d.faq === 'string' ? d.faq.slice(0, FAQ_MAX) : '',
  };
}

// ------------------------------------------------------------------ opening hours

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const DAY_NAMES: Record<string, string> = { sun: 'Sunday', mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday' };
const NAIROBI_OFFSET_MS = 3 * 60 * 60 * 1000; // Kenya has no daylight saving.

type Span = { open: number; close: number };
function parseSpan(v: unknown): Span | null {
  const m = typeof v === 'string' ? /^\s*(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})\s*$/.exec(v) : null;
  if (!m) return null;
  const open = Number(m[1]) * 60 + Number(m[2]);
  const close = Number(m[3]) * 60 + Number(m[4]);
  return close > open && close <= 24 * 60 ? { open, close } : null;
}

/** "18:00" → "6 PM", "08:30" → "8:30 AM". */
export function clock(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
}

export type HoursStatus = { open: true; closesAt: string } | { open: false; opensAt: string; day: string } | null;

/** Open now, or when it next opens, in Nairobi time. null when the business set no hours. */
export function hoursStatus(hours: unknown, now: Date): HoursStatus {
  if (!hours || typeof hours !== 'object') return null;
  const h = hours as Record<string, unknown>;
  const local = new Date(now.getTime() + NAIROBI_OFFSET_MS);
  const today = local.getUTCDay();
  const minute = local.getUTCHours() * 60 + local.getUTCMinutes();
  const span = parseSpan(h[DAYS[today]]);
  if (span && minute >= span.open && minute < span.close) return { open: true, closesAt: clock(span.close) };
  if (span && minute < span.open) return { open: false, opensAt: clock(span.open), day: 'today' };
  for (let i = 1; i <= 7; i++) {
    const key = DAYS[(today + i) % 7];
    const next = parseSpan(h[key]);
    if (next) return { open: false, opensAt: clock(next.open), day: i === 1 ? 'tomorrow' : `on ${DAY_NAMES[key]}` };
  }
  return null;
}

export function hoursLine(name: string, s: HoursStatus): string | null {
  if (!s) return null;
  if (s.open) return `${name} is open now until ${s.closesAt}.`;
  return `${name} is closed right now and opens ${s.day} at ${s.opensAt}.`;
}

// ------------------------------------------------------------------ the instant note

export const formatKes = (n: number) => `KES ${Math.round(n).toLocaleString('en-US')}`;

export type ListingFact = {
  title: string;
  price?: number | null;
  priceOnRequest?: boolean;
  availability?: string | null;
  condition?: string | null;
};

const AVAILABILITY: Record<string, string> = {
  in_stock: 'marked in stock',
  limited: 'marked as limited stock',
  out_of_stock: 'marked out of stock',
  on_order: 'available on order',
};

/** One honest line about the product the customer asked about, from its listing. */
export function listingLine(l: ListingFact, prices: boolean): string {
  const parts: string[] = [];
  if (prices && typeof l.price === 'number' && l.price > 0) parts.push(`listed at ${formatKes(l.price)}`);
  if (l.availability && AVAILABILITY[l.availability]) parts.push(AVAILABILITY[l.availability]);
  if (!parts.length) return '';
  return `The ${l.title} is ${parts.join(' and ')} on TechMtaani.`;
}

export function followUpLine(name: string, lang: 'en' | 'sw' = 'en'): string {
  return lang === 'sw'
    ? `${name} watakujibu wenyewe hapa hivi karibuni. Unaweza pia kuwapigia simu au kuwatumia WhatsApp kutoka kwenye ukurasa wao.`
    : `${name} will reply to you here personally as soon as they can. You can also call or WhatsApp them from their page.`;
}

/** The rules-only reply: thanks, hours, the listed price, and that the business will follow up. */
export function instantNote(o: { customer: string; shop: string; hours: HoursStatus; listing?: ListingFact | null; prices: boolean }): string {
  const first = o.customer.trim().split(/\s+/)[0];
  const lines = [`Hi${first && first.toLowerCase() !== 'guest' ? ` ${first}` : ''}, thanks for your message to ${o.shop}.`];
  const h = hoursLine(o.shop, o.hours);
  if (h) lines.push(h);
  const l = o.listing ? listingLine(o.listing, o.prices) : '';
  if (l) lines.push(l);
  return `${lines.join(' ')}\n\n${followUpLine(o.shop)}`;
}

// ------------------------------------------------------------------ checking an AI reply

/**
 * Amounts of money in a text: "KES 18,500", "Ksh 2500", "sh. 1,200", "18,500/-".
 * Used to make sure an AI reply never quotes a price the business didn't publish.
 */
export function moneyIn(text: string): number[] {
  const out: number[] = [];
  const re = /(?:\b(?:kes|kshs?|shs?|shillings?)\.?\s*(\d[\d,]*(?:\.\d+)?)|(\d[\d,]*(?:\.\d+)?)\s*(?:\/-|\s?(?:kes|kshs?|bob|shillings?)\b))/gi;
  for (const m of text.matchAll(re)) {
    const n = Number((m[1] ?? m[2]).replace(/,/g, ''));
    if (Number.isFinite(n)) out.push(n);
  }
  return out;
}

const PHONE = /(?:\+?254|\b0)[17]\d{8}\b/;
const LINK = /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|co\.ke|ke|net|org|online)\b/i;

/**
 * An AI reply is used only if every amount it mentions is one of the business's own
 * published prices (or none when prices are off), it has no phone number or link (those
 * could be made up), and it is short. Otherwise the instant note goes out instead.
 */
export function aiReplyOk(reply: string, allowedAmounts: number[]): boolean {
  const text = reply.trim();
  if (text.length < 10 || text.length > 700) return false;
  if (PHONE.test(text) || LINK.test(text)) return false;
  const allowed = new Set(allowedAmounts.map((n) => Math.round(n)));
  return moneyIn(text).every((n) => allowed.has(Math.round(n)));
}
