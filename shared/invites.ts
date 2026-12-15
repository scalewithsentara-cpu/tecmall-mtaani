/**
 * Where a sign-up came from, and matching accounts against the email outreach list.
 * Shared by the browser (src/lib/signupSource.ts) and the server (welcome email, admin).
 */

/** A link's ?ref= value, e.g. techmtaani.online/business?ref=email. Lowercase, short, safe. */
export function cleanRef(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const ref = value.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{0,31}$/.test(ref) ? ref : null;
}

/** Free mailbox providers: sharing one of these domains says nothing about the business. */
const FREE_MAIL = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.uk', 'ymail.com', 'rocketmail.com', 'outlook.com', 'hotmail.com',
  'hotmail.co.uk', 'live.com', 'msn.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me', 'protonmail.com',
  'gmx.com', 'mail.com', 'zoho.com', 'yandex.com',
]);

const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

/** Pulls every email address out of pasted text (one per line, commas, a copied column...). */
export function parseInviteEmails(text: string): string[] {
  const found = text.toLowerCase().match(/[^\s@<>"',;()[\]]+@[^\s@<>"',;()[\]]+\.[a-z]{2,}/g) ?? [];
  return [...new Set(found.filter((e) => EMAIL_RE.test(e) && e.length <= 254))].sort();
}

/**
 * Builds a matcher for the invited list: an account matches when its email is one we
 * invited, or shares a company domain with one (info@shop.co.ke invited, owner signs up
 * as jane@shop.co.ke). Gmail and other free providers only match on the full address.
 */
export function inviteMatcher(invited: string[]): (email: string | null | undefined) => boolean {
  const emails = new Set(invited.map((e) => e.trim().toLowerCase()));
  const domains = new Set(
    [...emails].map((e) => e.split('@')[1]).filter((d): d is string => Boolean(d) && !FREE_MAIL.has(d)),
  );
  return (email) => {
    const e = (email ?? '').trim().toLowerCase();
    if (!e) return false;
    if (emails.has(e)) return true;
    const domain = e.split('@')[1];
    return Boolean(domain) && domains.has(domain);
  };
}

/**
 * Turns a group's name ("Ruiru Town stage") into a short ?ref= code ("ruiru-town-stage")
 * for the customer group links made in /admin. Always passes cleanRef, or is null.
 */
export function groupRef(name: string): string | null {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/g, '');
  return cleanRef(slug);
}

/** Where a customer group link can open. */
export const GROUP_LANDINGS = {
  home: { path: '/', label: 'Homepage' },
  check: { path: '/diagnostics', label: 'Free AI phone check' },
  shops: { path: '/nearby', label: 'Shops nearby' },
} as const;
export type GroupLanding = keyof typeof GROUP_LANDINGS;

export function groupLink(ref: string, landing: GroupLanding, origin = 'https://techmtaani.online'): string {
  return `${origin}${GROUP_LANDINGS[landing].path}?ref=${encodeURIComponent(ref)}`;
}
