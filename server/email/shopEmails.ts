import { randomBytes } from 'node:crypto';
import { FieldValue, Timestamp, type DocumentSnapshot, type Firestore } from 'firebase-admin/firestore';
import { emailLayout, esc, firstName, type Email, type Mailer, type Stat, type Step } from './layout.js';

/**
 * Automatic emails to shops (run from GET /api/reminders by Vercel Cron, a few times a day).
 * Rule-based, at most ONE email per shop per day, in this order of importance:
 *
 *   1. Enquiry waiting  - a customer's enquiry has had no reply for 2+ hours (each enquiry once).
 *   2. Weekly report    - Mondays: views, Call/WhatsApp taps and enquiries this week, plus tips.
 *   3. We miss you      - the owner hasn't used TechMtaani for 3+ days: what they missed, plus
 *                          tips. At most once a week, and only 3 times in a row until they come back.
 *
 * Only real shops (not sample listings) that are live, with an owner account that has an email.
 * Each email has a "Stop these emails" link (emailPrefs/{uid}.off); the mailbox only takes
 * about 15-20 messages an hour, so each run sends at most `maxPerRun` and leaves the rest for
 * the next run. Everything sent is recorded in the server-only emailPrefs collection, so a
 * second run sends nothing new. Set EMAIL_NUDGES=off in Vercel to switch all of this off.
 */

export type OwnerInfo = { email?: string | null; displayName?: string | null; anonymous: boolean; lastActiveMs: number | null; createdMs: number | null };
export type ShopEmailDeps = {
  db: Firestore;
  send: Mailer;
  owners: (uids: string[]) => Promise<Map<string, OwnerInfo>>;
  siteUrl: string;
  now?: () => number;
  maxPerRun?: number;
};
export type ShopEmailKind = 'enquiry' | 'weekly' | 'inactive';

export const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const NAIROBI = 3 * HOUR; // UTC+3 all year
export const ENQUIRY_WAIT = 2 * HOUR;
const ENQUIRY_LOOKBACK = 30 * DAY;
export const INACTIVE_AFTER = 3 * DAY;
const NUDGE_EVERY = 7 * DAY;
const MAX_NUDGES_IN_A_ROW = 3;
const NEW_SHOP_GRACE = 3 * DAY;
export const MAX_PER_RUN = 8;

/** Days since 1970 (UTC). shopViews documents are keyed by it. */
export const dayNumber = (ms: number) => Math.floor(ms / DAY);
const nairobiDay = (ms: number) => new Date(ms + NAIROBI).toISOString().slice(0, 10);
const isMondayInNairobi = (ms: number) => new Date(ms + NAIROBI).getUTCDay() === 1;

type Shop = {
  uid: string;
  name: string;
  repairs: boolean;
  sales: boolean;
  hasPhotos: boolean;
  hasHours: boolean;
  verification: string;
  createdMs: number | null;
};
type Waiting = { id: string; fromName: string; subject: string; message: string; createdMs: number };
type Counts = { views: number; taps: number };
export type ShopFacts = {
  shop: Shop;
  owner: OwnerInfo;
  waiting: Waiting[];
  newWaiting: Waiting[];
  week: Counts & { enquiries: number };
  lastWeek: Counts & { enquiries: number };
  sinceActive: Counts & { enquiries: number } | null;
  services: number;
  listings: number;
  alertsOn: boolean;
  link: string | null;
};

type Result = { status: number; body: Record<string, unknown> };

export async function runShopEmails(deps: ShopEmailDeps): Promise<Result> {
  const { db } = deps;
  const now = deps.now?.() ?? Date.now();
  const today = nairobiDay(now);
  const shops = await liveShops(db);
  if (!shops.size) return { status: 200, body: { ok: true, sent: 0, shops: 0 } };
  const uids = [...shops.keys()];

  const [owners, prefs, enquiries, views] = await Promise.all([
    deps.owners(uids),
    getAll(db, uids.map((u) => `emailPrefs/${u}`)),
    db.collection('enquiries').where('createdAt', '>=', Timestamp.fromMillis(now - ENQUIRY_LOOKBACK)).get(),
    db.collection('shopViews').where('day', '>=', dayNumber(now) - 30).get(),
  ]);

  // Decide what each shop should get today, most important first.
  type Plan = { uid: string; kind: ShopEmailKind; facts: ShopFacts; prefs: DocumentSnapshot };
  const plans: Plan[] = [];
  for (const uid of uids) {
    const shop = shops.get(uid)!;
    const owner = owners.get(uid);
    const pref = prefs.get(`emailPrefs/${uid}`)!;
    if (!owner || owner.anonymous || !owner.email || !EMAIL_RE.test(owner.email)) continue;
    if (pref.get('off') === true || pref.get('lastSentDay') === today) continue;

    const mine = enquiries.docs.filter((e) => e.get('recipientUid') === uid);
    const waiting: Waiting[] = mine
      .filter((e) => e.get('status') === 'open' && !e.get('shopRepliedAt') && ms(e.get('createdAt')) <= now - ENQUIRY_WAIT)
      .map((e) => ({
        id: e.id,
        fromName: String(e.get('fromName') ?? '').slice(0, 40),
        subject: String(e.get('subject') ?? '').slice(0, 80),
        message: String(e.get('message') ?? ''),
        createdMs: ms(e.get('createdAt')),
      }))
      .sort((a, b) => b.createdMs - a.createdMs);
    const emailed = new Set((pref.get('enquiriesEmailed') as string[] | undefined) ?? []);
    const newWaiting = waiting.filter((w) => !emailed.has(w.id));

    const myViews = views.docs.filter((v) => v.get('shopUid') === uid);
    // Views are counted per UTC day; enquiries by their exact time.
    const count = (fromMs: number, toMs: number): Counts & { enquiries: number } => {
      const days = myViews.filter((v) => v.get('day') >= dayNumber(fromMs) && v.get('day') <= dayNumber(toMs - 1));
      return {
        views: sum(days, 'views'),
        taps: sum(days, 'calls') + sum(days, 'whatsapp'),
        enquiries: mine.filter((e) => ms(e.get('createdAt')) >= fromMs && ms(e.get('createdAt')) < toMs).length,
      };
    };
    const lastActive = owner.lastActiveMs;
    const facts: ShopFacts = {
      shop,
      owner,
      waiting,
      newWaiting,
      week: count(now - 7 * DAY, now + 1),
      lastWeek: count(now - 14 * DAY, now - 7 * DAY),
      sinceActive: lastActive ? count(lastActive, now + 1) : null,
      services: 0,
      listings: 0,
      alertsOn: false,
      link: null,
    };

    const createdMs = shop.createdMs ?? owner.createdMs;
    const settled = createdMs == null || now - createdMs >= NEW_SHOP_GRACE;
    // Coming back resets the "we miss you" count.
    const nudgeAt = ms(pref.get('nudgeAt'));
    const streak = lastActive && nudgeAt && lastActive > nudgeAt ? 0 : ((pref.get('nudgeStreak') as number | undefined) ?? 0);

    let kind: ShopEmailKind | null = null;
    if (newWaiting.length) kind = 'enquiry';
    else if (settled && isMondayInNairobi(now) && pref.get('weeklyDay') !== today) kind = 'weekly';
    else if (
      settled &&
      lastActive != null &&
      now - lastActive >= INACTIVE_AFTER &&
      (!nudgeAt || now - nudgeAt >= NUDGE_EVERY) &&
      streak < MAX_NUDGES_IN_A_ROW
    )
      kind = 'inactive';
    if (kind) plans.push({ uid, kind, facts, prefs: pref });
  }

  const order: Record<ShopEmailKind, number> = { enquiry: 0, weekly: 1, inactive: 2 };
  plans.sort((a, b) => order[a.kind] - order[b.kind]);
  const batch = plans.slice(0, deps.maxPerRun ?? MAX_PER_RUN);
  await addProfileFacts(db, batch.map((p) => p.facts));

  let sent = 0;
  const failed: string[] = [];
  for (const { uid, kind, facts, prefs: pref } of batch) {
    let key = pref.get('key') as string | undefined;
    if (!key) key = randomBytes(16).toString('hex');
    const unsubscribeUrl = `${deps.siteUrl}/email/unsubscribe?u=${encodeURIComponent(uid)}&k=${key}`;
    const email = shopEmail(kind, facts, { siteUrl: deps.siteUrl, unsubscribeUrl, now });
    // Record first (so a crash can't cause a double send), give it back if sending fails.
    const record: Record<string, unknown> = {
      key,
      lastSentDay: today,
      lastSentAt: FieldValue.serverTimestamp(),
      lastKind: kind,
      [`sent.${kind}`]: FieldValue.increment(1),
    };
    if (kind === 'enquiry') record.enquiriesEmailed = [...((pref.get('enquiriesEmailed') as string[] | undefined) ?? []), ...facts.newWaiting.map((w) => w.id)].slice(-100);
    if (kind === 'weekly') record.weeklyDay = today;
    if (kind === 'inactive') {
      const nudgeAt = ms(pref.get('nudgeAt'));
      const back = facts.owner.lastActiveMs && nudgeAt && facts.owner.lastActiveMs > nudgeAt;
      record.nudgeAt = Timestamp.fromMillis(now);
      record.nudgeStreak = back ? 1 : FieldValue.increment(1);
    }
    const ref = db.doc(`emailPrefs/${uid}`);
    const before = pref.exists ? pref.data() : null;
    await ref.set(record, { merge: true });
    try {
      await deps.send({
        ...email,
        to: facts.owner.email!,
        headers: {
          'List-Unsubscribe': `<${unsubscribeUrl}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
      });
      sent++;
    } catch (err) {
      console.error('shop email failed', kind, err instanceof Error ? err.message : err);
      failed.push(uid);
      await (before ? ref.set(before) : ref.set({ key })).catch(() => undefined);
      // The mailbox's hourly limit is probably reached: stop and let the next run carry on.
      break;
    }
  }
  return { status: 200, body: { ok: true, sent, failed: failed.length, due: plans.length, shops: shops.size } };
}

// ------------------------------------------------------------------ data

const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const ms = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : 0);
const sum = (docs: DocumentSnapshot[], field: string) => docs.reduce((n, d) => n + (Number(d.get(field)) || 0), 0);

async function getAll(db: Firestore, paths: string[]): Promise<Map<string, DocumentSnapshot>> {
  const out = new Map<string, DocumentSnapshot>();
  for (let i = 0; i < paths.length; i += 100) {
    const snaps = await db.getAll(...paths.slice(i, i + 100).map((p) => db.doc(p)));
    snaps.forEach((s) => out.set(s.ref.path, s));
  }
  return out;
}

/** Live, real shops (repair profiles and seller profiles merged per owner). */
async function liveShops(db: Firestore): Promise<Map<string, Shop>> {
  const [providers, sellers] = await Promise.all([
    db.collection('providers').where('published', '==', true).get(),
    db.collection('sellers').where('published', '==', true).get(),
  ]);
  const shops = new Map<string, Shop>();
  const add = (d: DocumentSnapshot, repairs: boolean) => {
    if (d.get('seed') === true || d.id.startsWith('seed-')) return;
    const mod = d.get('moderation.status');
    if (mod && mod !== 'ok') return;
    const had = shops.get(d.id);
    shops.set(d.id, {
      uid: d.id,
      name: had?.name || String(d.get('displayName') ?? '').slice(0, 80),
      repairs: (had?.repairs ?? false) || repairs,
      sales: (had?.sales ?? false) || !repairs,
      hasPhotos: (had?.hasPhotos ?? false) || Boolean(d.get('photoURL')) || ((d.get('photoUrls') as unknown[] | undefined)?.length ?? 0) > 0,
      hasHours: (had?.hasHours ?? false) || Object.keys((d.get('hours') as object | undefined) ?? {}).length > 0,
      verification: had?.verification === 'verified' ? 'verified' : String(d.get('verification.status') ?? 'unverified'),
      createdMs: had?.createdMs ?? (ms(d.get('createdAt')) || null),
    });
  };
  providers.docs.forEach((d) => add(d, true));
  sellers.docs.forEach((d) => add(d, false));
  return shops;
}

/** Services, products, phone alerts and shop link: what the tips are based on. Only for shops being emailed. */
async function addProfileFacts(db: Firestore, list: ShopFacts[]): Promise<void> {
  await Promise.all(
    list.map(async (f) => {
      const uid = f.shop.uid;
      const [services, listings, push, links] = await Promise.all([
        f.shop.repairs ? db.collection('services').where('ownerUid', '==', uid).get() : null,
        f.shop.sales ? db.collection('listings').where('ownerUid', '==', uid).get() : null,
        db.doc(`pushSubscriptions/${uid}`).get(),
        db.collection('shopLinks').where('ownerUid', '==', uid).get(),
      ]);
      f.services = services?.docs.filter((d) => (d.get('status') ?? 'active') === 'active').length ?? 0;
      f.listings = listings?.docs.filter((d) => (d.get('status') ?? 'active') === 'active').length ?? 0;
      f.alertsOn = ((push.get('subs') as unknown[] | undefined)?.length ?? 0) > 0;
      const newest = links.docs.sort((a, b) => ms(b.get('createdAt')) - ms(a.get('createdAt')))[0];
      f.link = newest?.id ?? null;
    }),
  );
}

// ------------------------------------------------------------------ emails

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const clip = (s: string, n: number) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

function ago(fromMs: number, now: number): string {
  const h = Math.max(1, Math.round((now - fromMs) / HOUR));
  if (h < 24) return h === 1 ? 'an hour ago' : `${h} hours ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

/** Up to `max` practical tips, the most useful first, based on what the shop's profile is missing. */
export function tips(f: ShopFacts, siteUrl: string, max = 3): Step[] {
  const hub = `${siteUrl}/business`;
  const out: Step[] = [];
  if (f.waiting.length && f.newWaiting.length === 0)
    out.push({ title: `Reply to ${plural(f.waiting.length, 'waiting customer')}`, text: 'Customers usually go with the shop that answers first. A short reply keeps the job yours.', href: hub, cta: 'Reply now' });
  if (f.shop.repairs && f.services === 0)
    out.push({ title: 'Add your services and prices', text: 'Shops with clear prices get more enquiries. Add the repairs you do, with a "from" price for each.', href: `${hub}?tab=services`, cta: 'Add services' });
  if (f.shop.sales && f.listings === 0)
    out.push({ title: 'List your products', text: 'Buyers search the Marketplace by phone and laptop model. Add your stock with a photo and a price.', href: `${hub}?tab=products`, cta: 'Add products' });
  if (!f.shop.hasPhotos)
    out.push({ title: 'Add photos of your shop', text: 'A logo and a photo of your shop front help customers trust you and find you on the street.', href: `${hub}?tab=profile`, cta: 'Add photos' });
  if (f.week.views >= 5 && f.week.taps === 0 && f.week.enquiries === 0)
    out.push({ title: 'Turn views into customers', text: 'People are looking at your shop but not contacting you yet. Clear prices, opening hours and a WhatsApp number make it easy to reach you.', href: `${hub}?tab=profile`, cta: 'Check my details' });
  if (f.shop.verification !== 'verified' && f.shop.verification !== 'pending')
    out.push({ title: 'Get your Verified badge', text: 'Customers pick verified shops first. Send your details from the Business Hub and we check them.', href: `${hub}?tab=profile`, cta: 'Get verified' });
  if (!f.alertsOn)
    out.push({ title: 'Turn on enquiry alerts', text: 'Get a free alert on your phone the moment a customer writes, so you can reply first.', href: hub, cta: 'Turn on alerts' });
  if (!f.shop.hasHours)
    out.push({ title: 'Add your opening hours', text: 'Customers want to know you are open before they walk over.', href: `${hub}?tab=profile`, cta: 'Add hours' });
  const linkText = f.link ? `${siteUrl.replace(/^https?:\/\//, '')}/${f.link}` : 'your shop link';
  out.push({
    title: 'Share your shop link',
    text: `Post ${linkText} on your WhatsApp Status and in your customer groups. Everyone who opens it can find you again later.`,
    href: f.link ? `${siteUrl}/${f.link}` : hub,
    cta: 'See my shop page',
  });
  return out.slice(0, max);
}

function trend(now: number, before: number): string {
  if (now === 0 && before === 0) return '';
  if (before === 0) return `That's ${plural(now, 'view')} more than last week.`;
  if (now > before) return `That's up from ${before} last week.`;
  if (now < before) return `That's down from ${before} last week, so this is a good week to share your shop link.`;
  return 'The same as last week.';
}

export function shopEmail(kind: ShopEmailKind, f: ShopFacts, ctx: { siteUrl: string; unsubscribeUrl: string; now: number }): Omit<Email, 'to'> {
  const { siteUrl, unsubscribeUrl, now } = ctx;
  const shop = f.shop.name || 'your shop';
  const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
  // An account named after the shop ("Iconic Textile KE") is not a person's name to greet.
  const first = f.owner.displayName && norm(f.owner.displayName) === norm(shop) ? '' : firstName(f.owner.displayName);
  const hello = first ? `Hi ${first},` : 'Hello,';
  const footer = {
    html: `You get this email because ${esc(shop)} has a free shop on <a href="${esc(siteUrl)}" style="color:#6b7894">techmtaani.online</a>. Replies come to our team. <a href="${esc(unsubscribeUrl)}" style="color:#6b7894">Stop these emails</a>.`,
    text: `You get this email because ${shop} has a free shop on techmtaani.online. Replies come to our team. Stop these emails: ${unsubscribeUrl}`,
  };
  const outro = ['Questions, or need help setting up? Just reply to this email.', 'The TechMtaani team'];
  const button = { href: `${siteUrl}/business`, label: 'Open my Business Hub' };

  if (kind === 'enquiry') {
    const list = f.newWaiting;
    const one = list.length === 1;
    const name = clip(list[0].fromName, 30) || 'A customer';
    const subject = one ? `${name} is waiting for a reply from ${shop}` : `${list.length} customers are waiting for a reply from ${shop}`;
    const steps: Step[] = list.slice(0, 3).map((w) => ({
      title: `${clip(w.fromName, 30) || 'A customer'}${w.subject ? `: ${clip(w.subject, 60)}` : ''}`,
      text: `"${clip(w.message, 140)}" · sent ${ago(w.createdMs, now)}`,
      href: `${siteUrl}/enquiries/${encodeURIComponent(w.id)}`,
      cta: 'Read and reply',
    }));
    const extra = tips(f, siteUrl, 10).filter((t) => t.title === 'Turn on enquiry alerts');
    const { html, text } = emailLayout({
      siteUrl,
      footer,
      preheader: one ? `They sent ${shop} an enquiry on TechMtaani ${ago(list[0].createdMs, now)}.` : `Customers sent ${shop} enquiries on TechMtaani.`,
      greeting: one ? 'A customer is waiting for you' : `${list.length} customers are waiting for you`,
      intro: [
        hello,
        one
          ? `${name} sent ${shop} an enquiry on TechMtaani ${ago(list[0].createdMs, now)} and hasn't had a reply yet. Customers usually go with the shop that answers first, so a quick reply can win you the job.`
          : `Customers sent ${shop} enquiries on TechMtaani and haven't had a reply yet. Customers usually go with the shop that answers first, so a quick reply can win you the job.`,
        'Already called or messaged them on WhatsApp? Open the enquiry and mark it done.',
      ],
      steps: [...steps, ...extra],
      button: { href: one ? steps[0].href : `${siteUrl}/business`, label: one ? 'Reply now' : 'Open my enquiries' },
      outro,
    });
    return { subject, html, text };
  }

  const stats = (c: Counts & { enquiries: number }): Stat[] => [
    { value: String(c.views), label: c.views === 1 ? 'person viewed your shop' : 'people viewed your shop' },
    { value: String(c.taps), label: c.taps === 1 ? 'tap on Call or WhatsApp' : 'taps on Call or WhatsApp' },
    { value: String(c.enquiries), label: c.enquiries === 1 ? 'enquiry' : 'enquiries' },
  ];

  if (kind === 'weekly') {
    const w = f.week;
    const subject = w.views > 0 ? `${shop}: ${plural(w.views, 'view')} on TechMtaani this week` : `${shop}: get your first customers on TechMtaani this week`;
    const { html, text } = emailLayout({
      siteUrl,
      footer,
      preheader: `${plural(w.views, 'view')}, ${plural(w.taps, 'tap')} on Call or WhatsApp and ${plural(w.enquiries, 'enquiry', 'enquiries')} in the last 7 days.`,
      greeting: `Your week on TechMtaani`,
      intro: [
        hello,
        w.views > 0
          ? `Here is how ${shop} did on TechMtaani in the last 7 days. ${trend(w.views, f.lastWeek.views)}`.trim()
          : `Nobody has opened ${shop} on TechMtaani in the last 7 days yet. The shops that get found are the ones that share their link and fill in their details. Here is where to start.`,
      ],
      stats: stats(w),
      stepsTitle: 'Do this to get more customers this week:',
      steps: tips(f, siteUrl, 3),
      button,
      outro,
    });
    return { subject, html, text };
  }

  // inactive
  const since = f.sinceActive ?? { views: 0, taps: 0, enquiries: 0 };
  const days = f.owner.lastActiveMs ? Math.max(1, Math.floor((now - f.owner.lastActiveMs) / DAY)) : null;
  const subject =
    f.waiting.length > 0
      ? `${shop}: ${plural(f.waiting.length, 'customer')} still waiting for your reply`
      : since.views > 0
        ? `${shop}: ${plural(since.views, 'person', 'people')} looked at your shop while you were away`
        : `${shop}: customers are looking for shops like yours`;
  const { html, text } = emailLayout({
    siteUrl,
    footer,
    preheader: `Here is what happened on TechMtaani since you last opened your Business Hub.`,
    greeting: 'Here is what you missed',
    intro: [
      hello,
      `${days ? `It's been ${plural(days, 'day')} since you last opened TechMtaani. ` : ''}Here is what happened at ${shop} since then:`,
    ],
    stats: stats(since),
    stepsTitle: 'A few minutes today can bring in more customers:',
    steps: tips(f, siteUrl, 3),
    button,
    outro,
  });
  return { subject, html, text };
}
