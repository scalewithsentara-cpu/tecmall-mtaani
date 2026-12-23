import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { cleanRef } from '../../shared/invites.js';
import { emailLayout, esc, firstName, type Email, type Mailer, type Step } from './layout.js';

export { firstName, type Email, type Mailer };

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

const oneTimeFooter = (siteUrl: string) => ({
  html: `You are getting this one-time email because you created an account on <a href="${esc(siteUrl)}" style="color:#6b7894">techmtaani.online</a>. If that wasn't you, you can ignore it.`,
  text: "You are getting this one-time email because you created an account on techmtaani.online. If that wasn't you, you can ignore it.",
});

export function customerWelcome({ name, siteUrl }: { name?: string | null; siteUrl: string }) {
  const first = firstName(name);
  const subject = 'Welcome to TechMtaani';
  const { html, text } = emailLayout({
    footer: oneTimeFooter(siteUrl),
    siteUrl,
    preheader: 'Fix it, find it, or buy it: help with your gadgets from people near you.',
    greeting: first ? `Karibu, ${first}!` : 'Karibu to TechMtaani!',
    intro: [
      'Your account is ready. TechMtaani helps you sort out your phone, laptop, TV and other gadgets with trusted shops and technicians near you.',
      'Here are three things you can do today:',
    ],
    steps: [
      { title: 'Ask anything about your gadget', text: 'Ask what is wrong, how healthy it is, or what a message means, in English or Kiswahili. You get a clear answer and what you can try yourself.', href: `${siteUrl}/diagnostics`, cta: 'Check my gadget' },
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
  const { html, text } = emailLayout({
    footer: oneTimeFooter(siteUrl),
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
