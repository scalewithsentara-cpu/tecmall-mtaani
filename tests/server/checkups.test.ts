/** My Gadgets check-up alerts against the Firestore emulator, with a fake sender. */
import { beforeEach, expect, test, vi } from 'vitest';
import { Timestamp } from 'firebase-admin/firestore';
import { adminDb } from '../../server/firebaseAdmin.js';
import type { Sender } from '../../server/push/push.js';
import { runCheckups } from '../../server/reminders/checkups.js';

const db = adminDb();
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-techmall';
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 23, 5);
const send = vi.fn<Sender>(async () => ({ statusCode: 201 }));
const deps = { db, send, generateKeys: () => ({ publicKey: 'PUB', privateKey: 'PRIV' }), now: () => NOW };
const gadget = (uid: string, days: number, extra = {}) => ({
  uid, brand: 'Apple', model: 'iPhone 12', name: null, checks: [], remindersOff: false, locale: 'en-KE',
  nextCheckAt: Timestamp.fromMillis(NOW + days * DAY), ...extra,
});
const payloads = () => send.mock.calls.map((c) => JSON.parse(c[1] as string));

beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  send.mockClear();
  for (const uid of ['amina', 'bob']) await db.doc(`pushSubscriptions/${uid}`).set({ subs: [{ endpoint: `https://push.example/${uid}`, keys: { p256dh: 'p', auth: 'a' } }] });
});

test('one alert per person, once per due date', async () => {
  await db.doc('gadgets/a1').set(gadget('amina', -1));
  await db.doc('gadgets/a2').set(gadget('amina', 0, { model: 'MacBook' }));
  await db.doc('gadgets/b1').set(gadget('bob', -2));
  await db.doc('gadgets/noalerts').set(gadget('cate', -2));
  expect(await runCheckups(deps)).toEqual({ due: 4, people: 3, sent: 2 });
  expect(payloads()).toEqual(expect.arrayContaining([
    expect.objectContaining({ title: '2 gadgets are due a check-up', url: '/gadgets' }),
    expect.objectContaining({ title: 'Check-up time for your Apple iPhone 12', url: '/gadgets/b1' }),
  ]));

  send.mockClear();
  expect(await runCheckups(deps)).toEqual({ due: 0, people: 0, sent: 0 });

  // Next month's check-up is announced again.
  await db.doc('gadgets/b1').update({ nextCheckAt: Timestamp.fromMillis(NOW - 1) });
  expect(await runCheckups(deps)).toMatchObject({ due: 1, sent: 1 });
});

test('not due, long overdue and switched-off gadgets get no alert', async () => {
  await db.doc('gadgets/later').set(gadget('amina', 3));
  await db.doc('gadgets/old').set(gadget('amina', -20));
  await db.doc('gadgets/off').set(gadget('amina', -1, { remindersOff: true }));
  expect(await runCheckups(deps)).toMatchObject({ due: 0 });
  expect(send).not.toHaveBeenCalled();
});

test('the alert is in the language the gadget was saved in', async () => {
  await db.doc('gadgets/s').set(gadget('amina', -1, { locale: 'sw-KE', name: 'Simu ya mama' }));
  await runCheckups(deps);
  expect(payloads()[0].title).toBe('Ni wakati wa kuangalia Simu ya mama');
});
