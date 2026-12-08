/** Welcome emails against the Firestore emulator, with a fake mailer. */
import { beforeEach, expect, test, vi } from 'vitest';
import { adminDb } from '../../server/firebaseAdmin.js';
import { handleWelcome, type AccountInfo, type Mailer, type WelcomeDeps } from '../../server/email/welcome.js';

const db = adminDb();
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-techmall';
const send = vi.fn<Mailer>(async () => undefined);
const accounts: Record<string, AccountInfo> = {
  amina: { email: 'amina@example.com', displayName: 'Amina Wanjiru', anonymous: false },
  pat: { email: 'pat@example.com', displayName: 'Pat Otieno', anonymous: false },
  guest: { email: null, displayName: null, anonymous: true },
};
let cap = 90;
const deps = (): WelcomeDeps => ({
  db,
  send,
  verify: async (t) => ({ uid: t }),
  account: async (uid) => accounts[uid] ?? { email: `${uid}@example.com`, anonymous: false },
  siteUrl: 'https://techmtaani.online',
  dailyCap: cap,
  now: () => new Date('2026-12-02T10:00:00Z'),
});
const call = (body: unknown, token?: string) =>
  handleWelcome(new Request('http://x', { method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body) }), deps());

beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  send.mockReset();
  send.mockResolvedValue(undefined);
  cap = 90;
});

test('a new customer gets one welcome email, addressed by first name', async () => {
  expect((await call({ kind: 'customer' }, 'amina')).body).toEqual({ ok: true, sent: true });
  expect(send).toHaveBeenCalledTimes(1);
  const mail = send.mock.calls[0][0];
  expect(mail.to).toBe('amina@example.com');
  expect(mail.subject).toBe('Welcome to TechMtaani');
  expect(mail.html).toContain('Karibu, Amina!');
  expect(mail.text).toContain('https://techmtaani.online/diagnostics');

  expect((await call({ kind: 'customer' }, 'amina')).body).toMatchObject({ sent: false, reason: 'already_sent' });
  expect(send).toHaveBeenCalledTimes(1);
});

test('a business gets its own welcome, matching what it offers', async () => {
  expect((await call({ kind: 'business' }, 'pat')).status).toBe(409); // no business yet
  await db.doc('providers/pat').set({ displayName: 'Pat <Repairs>', offers: ['repairs'] });
  await db.doc('shopLinks/pat-repairs').set({ ownerUid: 'pat' });
  expect((await call({ kind: 'business' }, 'pat')).body.sent).toBe(true);
  const mail = send.mock.calls[0][0];
  expect(mail.subject).toBe('Karibu to TechMtaani: your free trial has started');
  expect(mail.text).toContain('Pat <Repairs> is now on TechMtaani');
  expect(mail.html).toContain('Pat &lt;Repairs&gt;'); // escaped
  expect(mail.html).not.toContain('<Repairs>');
  expect(mail.text).toContain('/business?tab=services');
  expect(mail.text).not.toContain('/business?tab=products');
  expect(mail.text).toContain('techmtaani.online/pat-repairs');
  // The customer welcome is separate.
  expect((await call({ kind: 'customer' }, 'pat')).body.sent).toBe(true);
});

test('guests, strangers and bad requests get nothing', async () => {
  expect((await call({ kind: 'customer' }, 'guest')).body).toMatchObject({ sent: false, reason: 'no_email' });
  expect((await call({ kind: 'customer' })).status).toBe(401);
  expect((await call({ kind: 'spam' }, 'amina')).status).toBe(400);
  expect(send).not.toHaveBeenCalled();
});

test('a failed send can be retried; the daily cap holds', async () => {
  send.mockRejectedValueOnce(new Error('Resend 500'));
  await expect(call({ kind: 'customer' }, 'amina')).rejects.toThrow('Resend 500');
  expect((await call({ kind: 'customer' }, 'amina')).body.sent).toBe(true);

  cap = 3; // two tries for amina already counted
  expect((await call({ kind: 'customer' }, 'u1')).body.sent).toBe(true);
  expect((await call({ kind: 'customer' }, 'u2')).body).toMatchObject({ sent: false, reason: 'daily_cap' });
});

test('keeps the ?ref= link a sign-up came through, first one wins, even without an email', async () => {
  await db.doc('providers/pat').set({ displayName: 'Pat Repairs', offers: ['repairs'] });
  await call({ kind: 'business', ref: 'email' }, 'pat');
  await call({ kind: 'business', ref: 'poster' }, 'pat');
  await call({ kind: 'customer', ref: 'EMAIL' }, 'guest');
  await call({ kind: 'customer', ref: '<bad>' }, 'amina');
  expect((await db.doc('signupSources/pat').get()).get('business.ref')).toBe('email');
  expect((await db.doc('signupSources/guest').get()).get('customer.ref')).toBe('email');
  expect((await db.doc('signupSources/amina').get()).exists).toBe(false);
});
