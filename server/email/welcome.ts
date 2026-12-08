import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { cleanRef } from '../../shared/invites.js';

/**
 * Welcome emails (POST /api/welcome-email), sent from info@techmtaani.online (see
 * api/welcome-email.ts). The browser calls this right after someone creates an account
 * ({ kind: 'customer' }) or lists a business ({ kind: 'business' }).
 *
 * Safe to call more than once: each account gets each kind of welcome at most once,
 * tracked in the server-only welcomeEmails/{uid} collection (Firestore rules deny every
 * client read and write). A daily cap keeps us well inside the mailbox's sending limits and stops anyone
 * using sign-ups to spam strangers. Guests (anonymous accounts) and accounts without an
 * email address get nothing.
 */

export type WelcomeKind = 'customer' | 'business';
export type Email = { to: string; subject: string; html: string; text: string };
export type Mailer = (email: Email) => Promise<void>;
export type AccountInfo = { email?: string | null; displayName?: string | null; anonymous: boolean };
export type WelcomeDeps = {
  db: Firestore;
  verify: (token: string) => Promise<{ uid: string }>;
  account: (uid: string) => Promise<AccountInfo>;
  send: Mailer;
  /** Site address used in links, e.g. https://techmtaani.online */
  siteUrl: string;
  dailyCap?: number;
  now?: () => Date;
};
type Result = { status: number; body: Record<string, unknown> };
const fail = (status: number, code: string): Result => ({ status, body: { ok: false, code } });
export const DAILY_CAP = 90;

const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

export async function handleWelcome(request: Request, deps: WelcomeDeps): Promise<Result> {
  if (request.method !== 'POST') return fail(405, 'bad_request');
  let body: { kind?: unknown; ref?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return fail(400, 'bad_request');
  }
  const kind = body.kind;
  if (kind !== 'customer' && kind !== 'business') return fail(400, 'bad_request');

  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return fail(401, 'unauthenticated');
  let uid: string;
  try {
    uid = (await deps.verify(token)).uid;
  } catch {
    return fail(401, 'unauthenticated');
  }

  // Which link brought them (?ref=email from the shop outreach emails), for the admin page.
  // Kept whatever happens to the email itself.
  const ref = cleanRef(body.ref);
  if (ref) await recordSource(deps.db, uid, kind, ref);

  const who = await deps.account(uid);
  if (who.anonymous || !who.email || !EMAIL_RE.test(who.email) || who.email.length > 254) {
    return { status: 200, body: { ok: true, sent: false, reason: 'no_email' } };
  }

  const { db } = deps;
  let business: BusinessInfo | null = null;
  if (kind === 'business') {
    business = await loadBusiness(db, uid);
    if (!business) return fail(409, 'no_business');
  }

  // Claim the send (once per account and kind, within the daily cap) before sending.
  const now = (deps.now ?? (() => new Date()))();
  const day = now.toISOString().slice(0, 10);
  const mine = db.doc(`welcomeEmails/${uid}`);
  const counter = db.doc(`welcomeEmails/_daily-${day}`);
  const cap = deps.dailyCap ?? DAILY_CAP;
  const claim = await db.runTransaction(async (tx) => {
    const [m, c] = await Promise.all([tx.get(mine), tx.get(counter)]);
    if (m.get(kind)) return 'already' as const;
    const count = (c.get('count') as number | undefined) ?? 0;
    if (count >= cap) return 'capped' as const;
    tx.set(counter, { count: count + 1, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    tx.set(mine, { [kind]: FieldValue.serverTimestamp() }, { merge: true });
    return 'ok' as const;
  });
  if (claim === 'already') return { status: 200, body: { ok: true, sent: false, reason: 'already_sent' } };
  if (claim === 'capped') {
    console.warn('welcome email daily cap reached');
    return { status: 200, body: { ok: true, sent: false, reason: 'daily_cap' } };
  }

  const email =
    kind === 'customer'
      ? customerWelcome({ name: who.displayName, siteUrl: deps.siteUrl })
      : businessWelcome({ name: who.displayName, business: business!, siteUrl: deps.siteUrl });
  try {
    await deps.send({ ...email, to: who.email });
  } catch (err) {
    // Give the claim back so a later call can try again.
    await mine.set({ [kind]: FieldValue.delete() }, { merge: true }).catch(() => undefined);
    throw err;
  }
  return { status: 200, body: { ok: true, sent: true } };
}

/**
 * signupSources/{uid} (server only): the first ?ref= link an account signed up through,
 * per kind. A later call never overwrites it.
 */
async function recordSource(db: Firestore, uid: string, kind: WelcomeKind, ref: string): Promise<void> {
  const doc = db.doc(`signupSources/${uid}`);
  try {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(doc);
      if (snap.get(kind)) return;
      tx.set(doc, { [kind]: { ref, at: FieldValue.serverTimestamp() } }, { merge: true });
    });
  } catch (err) {
    console.warn('could not record sign-up source', err instanceof Error ? err.message : err);
  }
}

type BusinessInfo = { displayName: string; repairs: boolean; sales: boolean; link: string | null };

async function loadBusiness(db: Firestore, uid: string): Promise<BusinessInfo | null> {
  const [p, s, links] = await Promise.all([
    db.doc(`providers/${uid}`).get(),
    db.doc(`sellers/${uid}`).get(),
    db.collection('shopLinks').where('ownerUid', '==', uid).limit(1).get().catch(() => null),
  ]);
  if (!p.exists && !s.exists) return null;
  const doc = p.exists ? p : s;
  const offers = (doc.get('offers') as string[] | undefined) ?? [...(p.exists ? ['repairs'] : []), ...(s.exists ? ['sales'] : [])];
  return {
    displayName: String(doc.get('displayName') ?? '').slice(0, 80),
    repairs: offers.includes('repairs'),
    sales: offers.includes('sales'),
    link: links && !links.empty ? links.docs[0].id : null,
  };
}

// ------------------------------------------------------------------ templates

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
// Words that start a business name or a placeholder rather than a person's first name.
const NOT_A_NAME = new Set(['the', 'a', 'an', 'my', 'our', 'mr', 'mrs', 'ms', 'dr', 'test', 'testing', 'shop', 'store', 'user', 'admin', 'hello', 'hi', 'info', 'na', 'none']);
const BUSINESS_WORD = /\b(shop|shops|store|stores|repairs?|electronics?|phones?|mobiles?|computers?|laptops?|tech|technolog(y|ies)|enterprises?|ltd|limited|ventures|solutions|services|agency|hub|centre|center|accessories|gadgets?|co)\b/i;

/** A person's first name for the greeting, or '' when the name is missing or looks like a business. */
export function firstName(name?: string | null): string {
  const clean = (name ?? '').trim();
  if (!clean || BUSINESS_WORD.test(clean)) return '';
  const first = clean.split(/\s+/)[0];
  if (first.length < 2 || first.length > 30 || NOT_A_NAME.has(first.toLowerCase()) || !/^\p{L}[\p{L}'-]*$/u.test(first)) return '';
  return first.charAt(0).toUpperCase() + first.slice(1);
}

/** PNG (not SVG: many email apps block SVG). Always the live site's copy, so it loads in any inbox. */
const LOGO_URL = 'https://techmtaani.online/icons/icon-192.png';

type Step = { title: string; text: string; href: string; cta: string };

function layout(opts: { preheader: string; greeting: string; intro: string[]; steps: Step[]; button: { href: string; label: string }; outro: string[]; siteUrl: string }) {
  const { preheader, greeting, intro, steps, button, outro, siteUrl } = opts;
  const p = (t: string) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:#10234a">${esc(t)}</p>`;
  const stepRows = steps
    .map(
      (s, i) => `<tr><td style="padding:0 0 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e8f0ff;border-radius:12px"><tr>
    <td width="44" valign="top" style="padding:14px 0 14px 14px"><div style="width:30px;height:30px;border-radius:15px;background:#075bff;color:#ffffff;font-weight:700;font-size:15px;line-height:30px;text-align:center">${i + 1}</div></td>
    <td style="padding:14px 14px 14px 10px">
      <p style="margin:0 0 4px;font-size:16px;font-weight:700;color:#10234a">${esc(s.title)}</p>
      <p style="margin:0 0 6px;font-size:14px;line-height:1.5;color:#33456b">${esc(s.text)}</p>
      <a href="${esc(s.href)}" style="font-size:14px;font-weight:700;color:#075bff;text-decoration:none">${esc(s.cta)} &rarr;</a>
    </td></tr></table>
</td></tr>`,
    )
    .join('\n');

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TechMtaani</title></head>
<body style="margin:0;padding:0;background:#f3f5f9;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
  <tr><td style="background:#10234a;padding:22px 24px">
    <a href="${esc(siteUrl)}" style="text-decoration:none"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td valign="middle" style="padding-right:10px"><img src="${esc(LOGO_URL)}" width="40" height="40" alt="TechMtaani" style="display:block;border:0;border-radius:10px"></td>
      <td valign="middle" style="font-size:22px;font-weight:800;color:#ffffff">Tech<span style="color:#ffd43b">Mtaani</span></td>
    </tr></table></a>
  </td></tr>
  <tr><td style="padding:26px 24px 8px">
    <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:#10234a">${esc(greeting)}</h1>
    ${intro.map(p).join('\n    ')}
  </td></tr>
  <tr><td style="padding:4px 24px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${stepRows}</table></td></tr>
  <tr><td align="center" style="padding:10px 24px 22px">
    <a href="${esc(button.href)}" style="display:inline-block;background:#ffd43b;color:#10234a;font-weight:800;font-size:16px;text-decoration:none;padding:14px 26px;border-radius:999px">${esc(button.label)}</a>
  </td></tr>
  <tr><td style="padding:0 24px 22px">${outro.map(p).join('\n    ')}</td></tr>
  <tr><td style="background:#f3f5f9;padding:16px 24px;font-size:12px;line-height:1.5;color:#6b7894">
    You are getting this one-time email because you created an account on <a href="${esc(siteUrl)}" style="color:#6b7894">techmtaani.online</a>. If that wasn't you, you can ignore it.
  </td></tr>
</table>
</td></tr></table>
</body></html>`;

  const text = [
    greeting,
    '',
    ...intro.flatMap((t) => [t, '']),
    ...steps.flatMap((s, i) => [`${i + 1}. ${s.title}`, `   ${s.text}`, `   ${s.href}`, '']),
    `${button.label}: ${button.href}`,
    '',
    ...outro.flatMap((t) => [t, '']),
    '--',
    `You are getting this one-time email because you created an account on techmtaani.online. If that wasn't you, you can ignore it.`,
  ].join('\n');
  return { html, text };
}

export function customerWelcome({ name, siteUrl }: { name?: string | null; siteUrl: string }) {
  const first = firstName(name);
  const subject = 'Welcome to TechMtaani';
  const { html, text } = layout({
    siteUrl,
    preheader: 'Fix it, find it, or buy it: help with your gadgets from people near you.',
    greeting: first ? `Karibu, ${first}!` : 'Karibu to TechMtaani!',
    intro: [
      'Your account is ready. TechMtaani helps you sort out your phone, laptop, TV and other gadgets with trusted shops and technicians near you.',
      'Here are three things you can do today:',
    ],
    steps: [
      { title: 'Find out what is wrong', text: 'Describe the problem (in English or Kiswahili) and Smart Diagnostics tells you the likely cause, what you can try yourself, and a fair repair price.', href: `${siteUrl}/diagnostics`, cta: 'Check my gadget' },
      { title: 'Find a repairer near you', text: 'See repair shops around you with their services, prices and hours. Call, WhatsApp or send an enquiry.', href: `${siteUrl}/nearby`, cta: 'Find nearby shops' },
      { title: 'Buy from trusted sellers', text: 'Compare phones, laptops and accessories from local shops before you go.', href: `${siteUrl}/marketplace`, cta: 'Browse the Marketplace' },
    ],
    button: { href: siteUrl, label: 'Open TechMtaani' },
    outro: ['Every enquiry and reply you send is kept in your account, so you can pick up where you left off.', 'Karibu sana,', 'The TechMtaani team'],
  });
  return { subject, html, text };
}

export function businessWelcome({ name, business, siteUrl }: { name?: string | null; business: BusinessInfo; siteUrl: string }) {
  const first = firstName(name);
  const shop = business.displayName || 'your business';
  const subject = 'Karibu to TechMtaani: your free trial has started';
  const where = [business.repairs && 'Nearby Services', business.sales && 'the Marketplace'].filter(Boolean).join(' and ');
  const steps: Step[] = [];
  if (business.repairs) {
    steps.push({ title: 'Add your services and prices', text: 'Customers choose shops that show clear prices. Add the repairs you do, with a price range for each.', href: `${siteUrl}/business?tab=services`, cta: 'Add services' });
  }
  if (business.sales) {
    steps.push({ title: 'List your products', text: 'Add your phones, laptops and accessories with photos and prices so buyers can find them on the Marketplace.', href: `${siteUrl}/business?tab=products`, cta: 'Add products' });
  }
  steps.push({ title: 'Turn on enquiry alerts', text: 'Get a free alert on your phone the moment a customer sends an enquiry, so you reply first and win the job.', href: `${siteUrl}/business`, cta: 'Turn on alerts' });
  steps.push(
    business.link
      ? { title: 'Share your shop link', text: `Put ${siteUrl.replace(/^https?:\/\//, '')}/${business.link} on WhatsApp, your status and your shop sign. Every customer you send there can reach you again later.`, href: `${siteUrl}/${business.link}`, cta: 'See my shop page' }
      : { title: 'Ask for your verified badge', text: 'Verified businesses get more trust and more enquiries. Send your details from the Business Hub.', href: `${siteUrl}/business?tab=profile`, cta: 'Get verified' },
  );
  const { html, text } = layout({
    siteUrl,
    preheader: `${shop} is on TechMtaani, free during the trial. Here is how to get your first customers.`,
    greeting: first ? `Karibu, ${first}!` : 'Karibu to TechMtaani!',
    intro: [
      `${shop} is now on TechMtaani${where ? `, on ${where}` : ''}. Customers can find you, call you, WhatsApp you and send you enquiries.`,
      'You are joining during our free trial, so everything is free for your shop: your listing, customer enquiries, phone alerts and your own shop link. We are building TechMtaani together with our first shops, so your ideas shape what comes next.',
      'Do these next to get your first customers:',
    ],
    steps,
    button: { href: `${siteUrl}/business`, label: 'Open my Business Hub' },
    outro: ['Questions, or an idea that would help your shop? Just reply to this email. We read every reply and will help you set up.', 'Karibu sana,', 'The TechMtaani team'],
  });
  return { subject, html, text };
}
