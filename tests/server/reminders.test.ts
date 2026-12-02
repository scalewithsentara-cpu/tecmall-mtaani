/** Daily repeat-customer reminders against the Firestore emulator, with a fake sender. */
import { beforeEach, expect, test, vi } from 'vitest';
import { Timestamp } from 'firebase-admin/firestore';
import { adminDb } from '../../server/firebaseAdmin.js';
import type { Sender } from '../../server/push/push.js';
import { cronAllowed, runReminders } from '../../server/reminders/reminders.js';

const db = adminDb();
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-techmall';
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 2, 5);
const send = vi.fn<Sender>(async () => ({ statusCode: 201 }));
const deps = { db, send, generateKeys: () => ({ publicKey: 'PUB', privateKey: 'PRIV' }), now: () => NOW };
const sub = (n: number) => ({ endpoint: `https://push.example/${n}`, keys: { p256dh: 'p', auth: 'a' } });
const job = (extra: Record<string, unknown>) => ({
  shopUid: 'pat', shopName: 'Pat Repairs', customerId: 'pat_u_amina', customerName: 'Amina', customerUid: 'amina', device: 'Samsung A14',
  warrantyEndsAt: null, checkAt: null, checkNote: '', followedUp: [], remindersOff: false, createdAt: Timestamp.fromMillis(NOW - 60 * DAY), ...extra,
});

beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  send.mockClear();
  await db.doc('pushSubscriptions/amina').set({ subs: [sub(1)] });
  await db.doc('pushSubscriptions/pat').set({ subs: [sub(2)] });
});

test('due warranty, check and thank-you alerts go out once; the shop gets one summary', async () => {
  await db.doc('jobs/w').set(job({ warrantyEndsAt: Timestamp.fromMillis(NOW + 3 * DAY) }));
  await db.doc('jobs/c').set(job({ checkAt: Timestamp.fromMillis(NOW - DAY), checkNote: 'battery health' }));
  await db.doc('jobs/t').set(job({ createdAt: Timestamp.fromMillis(NOW - DAY), customerUid: null }));
  await db.doc('jobs/later').set(job({ warrantyEndsAt: Timestamp.fromMillis(NOW + 20 * DAY) }));

  const first = await runReminders(deps);
  expect(first.body).toMatchObject({ ok: true, due: 3, customers: 2, shops: 1 });
  const payloads = send.mock.calls.map((c) => JSON.parse(c[1] as string));
  expect(payloads.map((p) => p.title)).toEqual(
    expect.arrayContaining(['Your Samsung A14 warranty ends on 5 Dec', 'Time for a check on your Samsung A14', '3 customers to follow up today']),
  );
  expect(payloads.find((p) => p.title.includes('follow up')).url).toBe('/business?tab=customers');
  expect((await db.doc('jobs/w').get()).get('reminded.warranty')).toBeTruthy();

  send.mockClear();
  expect((await runReminders(deps)).body).toMatchObject({ due: 0 });
  expect(send).not.toHaveBeenCalled();
});

test('switched-off reminders and follow-ups the shop already did are skipped', async () => {
  await db.doc('jobs/off').set(job({ warrantyEndsAt: Timestamp.fromMillis(NOW + DAY), remindersOff: true }));
  await db.doc('jobs/done').set(job({ checkAt: Timestamp.fromMillis(NOW - DAY), followedUp: ['check'] }));
  expect((await runReminders(deps)).body).toMatchObject({ due: 0 });
  expect(send).not.toHaveBeenCalled();
});

test('the cron secret is required when set', () => {
  const req = (h?: string) => new Request('http://x/api/reminders', { headers: h ? { authorization: h } : {} });
  expect(cronAllowed(req(), undefined)).toBe(true);
  expect(cronAllowed(req(), 's3cret')).toBe(false);
  expect(cronAllowed(req('Bearer s3cret'), 's3cret')).toBe(true);
});
