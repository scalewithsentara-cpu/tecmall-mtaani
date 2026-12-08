/** Automatic shop emails and "stop these emails", against the Firestore emulator, with a fake mailer. */
import { beforeEach, expect, test, vi } from 'vitest';
import { Timestamp } from 'firebase-admin/firestore';
import { adminDb } from '../../server/firebaseAdmin.js';
import type { Mailer } from '../../server/email/layout.js';
import { DAY, dayNumber, runShopEmails, type OwnerInfo } from '../../server/email/shopEmails.js';
import { handleUnsubscribe } from '../../server/email/unsubscribe.js';

const db = adminDb();
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-techmall';
const HOUR = 3_600_000;
const MONDAY = Date.UTC(2026, 11, 7, 5); // Mon 7 Dec 2026, 08:00 in Nairobi
const TUESDAY = MONDAY + DAY;
const send = vi.fn<Mailer>(async () => undefined);
let people: Record<string, OwnerInfo>;
const deps = (now: number, extra = {}) => ({
  db,
  send,
  siteUrl: 'https://techmtaani.online',
  now: () => now,
  owners: async (uids: string[]) => new Map(uids.filter((u) => people[u]).map((u) => [u, people[u]])),
  ...extra,
});
const shop = (name: string, extra: Record<string, unknown> = {}) => ({
  ownerUid: 'x', displayName: name, published: true, offers: ['repairs'], moderation: { status: 'ok' },
  verification: { status: 'unverified' }, createdAt: Timestamp.fromMillis(MONDAY - 30 * DAY), ...extra,
});
const enquiry = (to: string, at: number, extra: Record<string, unknown> = {}) => ({
  recipientUid: to, fromUid: 'amina', fromName: 'Amina', subject: 'Cracked screen', message: 'My Samsung A14 screen is cracked. How much?',
  status: 'open', createdAt: Timestamp.fromMillis(at), ...extra,
});

beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  send.mockReset();
  send.mockResolvedValue(undefined);
  people = {
    pat: { email: 'pat@example.com', displayName: 'Pat Otieno', anonymous: false, lastActiveMs: TUESDAY - HOUR, createdMs: MONDAY - 30 * DAY },
    iconic: { email: 'iconic@example.com', displayName: 'Iconic Textile KE', anonymous: false, lastActiveMs: TUESDAY - 10 * DAY, createdMs: MONDAY - 30 * DAY },
  };
  await db.doc('providers/pat').set(shop('Pat Repairs'));
  await db.doc('providers/iconic').set(shop('Iconic Textile KE'));
  await db.doc('providers/seed-1').set(shop('Sample Shop', { seed: true }));
});

test('an unanswered enquiry is emailed once, after 2 hours, to the shop it was sent to', async () => {
  await db.doc('enquiries/e1').set(enquiry('iconic', TUESDAY - 3 * DAY));
  await db.doc('enquiries/fresh').set(enquiry('pat', TUESDAY - HOUR / 2));
  await db.doc('enquiries/answered').set(enquiry('pat', TUESDAY - 5 * HOUR, { shopRepliedAt: Timestamp.fromMillis(TUESDAY - 4 * HOUR), status: 'responded' }));

  const first = await runShopEmails(deps(TUESDAY));
  expect(first.body).toMatchObject({ ok: true, sent: 1 });
  const mail = send.mock.calls[0][0];
  expect(mail.to).toBe('iconic@example.com');
  expect(mail.subject).toBe('Amina is waiting for a reply from Iconic Textile KE');
  expect(mail.html).toContain('https://techmtaani.online/enquiries/e1');
  expect(mail.html).toContain('Hello,'); // business-looking account name: no first name
  expect(mail.headers?.['List-Unsubscribe']).toMatch(/^<https:\/\/techmtaani\.online\/email\/unsubscribe\?u=iconic&k=[a-f0-9]{32}>$/);

  // Same day: nothing more. Next day: that enquiry is not emailed again.
  send.mockClear();
  expect((await runShopEmails(deps(TUESDAY + HOUR))).body).toMatchObject({ sent: 0 });
  await runShopEmails(deps(TUESDAY + DAY)); // iconic has been away 11 days now: "we miss you"
  const nudge = send.mock.calls.map((c) => c[0]).find((m) => m.to === 'iconic@example.com')!;
  expect(nudge.subject).toBe('Iconic Textile KE: 1 customer still waiting for your reply');
  expect(nudge.html).not.toContain('enquiries/e1"'); // the enquiry itself is not listed again
});

test('Monday report counts views, taps and enquiries, with tips for what is missing', async () => {
  const today = dayNumber(MONDAY);
  await db.doc(`shopViews/pat_${today - 1}`).set({ shopUid: 'pat', day: today - 1, views: 9, calls: 1, whatsapp: 2 });
  await db.doc(`shopViews/pat_${today - 3}`).set({ shopUid: 'pat', day: today - 3, views: 6 });
  await db.doc(`shopViews/pat_${today - 10}`).set({ shopUid: 'pat', day: today - 10, views: 4 });
  await db.doc('enquiries/old').set(enquiry('pat', MONDAY - 2 * DAY, { status: 'closed' }));
  people.pat.lastActiveMs = MONDAY - HOUR;
  people.iconic.lastActiveMs = MONDAY - HOUR;

  expect((await runShopEmails(deps(MONDAY))).body).toMatchObject({ sent: 2 });
  const pat = send.mock.calls.map((c) => c[0]).find((m) => m.to === 'pat@example.com')!;
  expect(pat.subject).toBe('Pat Repairs: 15 views on TechMtaani this week');
  expect(pat.text).toContain('15 people viewed your shop · 3 taps on Call or WhatsApp · 1 enquiry');
  expect(pat.text).toContain("That's up from 4 last week.");
  expect(pat.text).toContain('Add your services and prices');
  expect(pat.html).toContain('Hi Pat,');
  const iconic = send.mock.calls.map((c) => c[0]).find((m) => m.to === 'iconic@example.com')!;
  expect(iconic.subject).toBe('Iconic Textile KE: get your first customers on TechMtaani this week');

  send.mockClear();
  expect((await runShopEmails(deps(MONDAY + 5 * HOUR))).body).toMatchObject({ sent: 0 });
});

test('"we miss you" goes after 3 quiet days, weekly at most, and stops after 3 in a row', async () => {
  await db.doc('providers/pat').delete();
  let now = TUESDAY;
  const sentDays: number[] = [];
  for (let d = 0; d < 40; d++, now += DAY) {
    if (new Date(now + 3 * HOUR).getUTCDay() === 1) continue; // skip Mondays (weekly report instead)
    send.mockClear();
    await runShopEmails(deps(now));
    if (send.mock.calls.length) sentDays.push(d);
  }
  expect(sentDays).toEqual([0, 7, 14]);

  // Coming back resets it.
  people.iconic.lastActiveMs = now;
  now += 4 * DAY;
  if (new Date(now + 3 * HOUR).getUTCDay() === 1) now += DAY;
  send.mockClear();
  await runShopEmails(deps(now));
  expect(send).toHaveBeenCalledTimes(1);
});

test('no email to sample shops, guests, new shops, or after "stop these emails"; at most N per run', async () => {
  people['seed-1'] = { ...people.iconic, email: 'seed@example.com' };
  people.pat = { ...people.pat, anonymous: true };
  await db.doc('providers/new').set(shop('New Shop', { createdAt: Timestamp.fromMillis(TUESDAY - DAY) }));
  people.new = { email: 'new@example.com', displayName: 'Neema', anonymous: false, lastActiveMs: TUESDAY - 4 * DAY, createdMs: TUESDAY - DAY };
  await db.doc('emailPrefs/iconic').set({ off: true, key: 'a'.repeat(32) });
  await db.doc('enquiries/e1').set(enquiry('iconic', TUESDAY - 3 * DAY));
  expect((await runShopEmails(deps(TUESDAY))).body).toMatchObject({ sent: 0 });

  await db.doc('emailPrefs/iconic').delete();
  await db.doc('enquiries/e2').set(enquiry('new', TUESDAY - 3 * HOUR));
  expect((await runShopEmails(deps(TUESDAY, { maxPerRun: 1 }))).body).toMatchObject({ sent: 1, due: 2 });
  expect((await runShopEmails(deps(TUESDAY + HOUR, { maxPerRun: 1 }))).body).toMatchObject({ sent: 1, due: 1 });
});

test('a failed send is given back and stops the run, so the next run tries again', async () => {
  await db.doc('enquiries/e1').set(enquiry('iconic', TUESDAY - 3 * DAY));
  send.mockRejectedValueOnce(new Error('too many messages'));
  expect((await runShopEmails(deps(TUESDAY))).body).toMatchObject({ sent: 0, failed: 1 });
  expect((await runShopEmails(deps(TUESDAY + HOUR))).body).toMatchObject({ sent: 1 });
});

test('stop these emails: the link shows a button, the button (or one-click) switches them off', async () => {
  await db.doc('enquiries/e1').set(enquiry('iconic', TUESDAY - 3 * DAY));
  await runShopEmails(deps(TUESDAY));
  const link = send.mock.calls[0][0].headers!['List-Unsubscribe'].slice(1, -1);
  const shown = await handleUnsubscribe(new Request(link), db, 'https://techmtaani.online');
  expect(shown.html).toContain('Stop these emails');
  expect((await db.doc('emailPrefs/iconic').get()).get('off')).toBeUndefined(); // looking changes nothing

  const oneClick = await handleUnsubscribe(new Request(link, { method: 'POST', body: 'List-Unsubscribe=One-Click' }), db, 'https://techmtaani.online');
  expect(oneClick.status).toBe(200);
  expect((await db.doc('emailPrefs/iconic').get()).get('off')).toBe(true);

  await handleUnsubscribe(new Request(link, { method: 'POST', body: 'action=on' }), db, 'https://techmtaani.online');
  expect((await db.doc('emailPrefs/iconic').get()).get('off')).toBe(false);

  const wrong = await handleUnsubscribe(new Request(link.replace(/k=[a-f0-9]+/, `k=${'0'.repeat(32)}`), { method: 'POST', body: 'action=off' }), db, 'https://techmtaani.online');
  expect(wrong.status).toBe(404);
  expect((await db.doc('emailPrefs/iconic').get()).get('off')).toBe(false);
});
