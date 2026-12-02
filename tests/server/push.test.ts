/** Enquiry alerts (Web Push) against the Firestore emulator, with a fake sender. */
import { beforeEach, expect, test, vi } from 'vitest';
import { Timestamp } from 'firebase-admin/firestore';
import { adminDb } from '../../server/firebaseAdmin.js';
import { handlePush, type PushDeps, type Sender } from '../../server/push/push.js';

const db = adminDb();
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-techmall';
const send = vi.fn<Sender>(async () => ({ statusCode: 201 }));
const generateKeys = vi.fn(() => ({ publicKey: 'PUB', privateKey: 'PRIV' }));
const deps: PushDeps = { db, send, generateKeys, verify: async (t) => ({ uid: t }) };
const call = (body: unknown, token?: string) =>
  handlePush(new Request('http://x', { method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body) }), deps);
const sub = (n: number) => ({ endpoint: `https://push.example/${n}`, keys: { p256dh: 'p', auth: 'a' } });

beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  send.mockClear();
  generateKeys.mockClear();
  await db.doc('providers/pat').set({ displayName: 'Pat Repairs' });
  await db.doc('enquiries/e1').set({ fromUid: 'amina', fromName: 'Amina', recipientUid: 'pat', message: 'Screen cracked', status: 'open', lastMessageAt: Timestamp.fromMillis(1000) });
});

test('makes one key pair and hands out only the public key', async () => {
  const a = await call({ action: 'key' });
  const b = await call({ action: 'key' });
  expect(a.body.publicKey).toBe('PUB');
  expect(b.body).toEqual({ ok: true, publicKey: 'PUB' });
  expect(generateKeys).toHaveBeenCalledTimes(1);
});

test('a new enquiry alerts the shop once; a reply alerts the customer', async () => {
  await call({ action: 'subscribe', subscription: sub(1) }, 'pat');
  await call({ action: 'subscribe', subscription: sub(2) }, 'amina');

  const first = await call({ action: 'notify', enquiryId: 'e1' }, 'amina');
  expect(first.body.sent).toBe(1);
  expect(send.mock.calls[0][0]).toEqual(sub(1));
  expect(JSON.parse(send.mock.calls[0][1] as string)).toMatchObject({ title: 'New enquiry from Amina', body: 'Screen cracked', url: '/enquiries/e1' });

  expect((await call({ action: 'notify', enquiryId: 'e1' }, 'amina')).body.sent).toBe(0); // nothing new

  await db.doc('enquiries/e1/messages/m1').set({ senderUid: 'pat', body: 'Bring it at 4', createdAt: Timestamp.fromMillis(2000) });
  await db.doc('enquiries/e1').update({ lastMessageAt: Timestamp.fromMillis(2000), status: 'responded' });
  const reply = await call({ action: 'notify', enquiryId: 'e1' }, 'pat');
  expect(reply.body.sent).toBe(1);
  expect(JSON.parse(send.mock.calls[1][1] as string)).toMatchObject({ title: 'Pat Repairs replied', body: 'Bring it at 4' });
});

test('outsiders cannot trigger alerts; dead devices are dropped', async () => {
  expect((await call({ action: 'notify', enquiryId: 'e1' }, 'mo')).status).toBe(403);
  expect((await call({ action: 'notify', enquiryId: 'e1' })).status).toBe(401);
  await call({ action: 'subscribe', subscription: sub(1) }, 'pat');
  send.mockRejectedValueOnce(Object.assign(new Error('gone'), { statusCode: 410 }));
  await call({ action: 'notify', enquiryId: 'e1' }, 'amina');
  expect((await db.doc('pushSubscriptions/pat').get()).get('subs')).toEqual([]);
});

test('rejects malformed subscriptions and keeps at most 5 devices', async () => {
  expect((await call({ action: 'subscribe', subscription: { endpoint: 'http://insecure' } }, 'pat')).status).toBe(400);
  for (let i = 0; i < 7; i++) await call({ action: 'subscribe', subscription: sub(i) }, 'pat');
  expect(((await db.doc('pushSubscriptions/pat').get()).get('subs') as unknown[]).length).toBe(5);
});

test("TechMtaani's own store: enquiries alert every admin, and an admin's reply alerts the customer", async () => {
  await db.doc('sellers/techmall').set({ displayName: 'TechMtaani' });
  await db.doc('users/boss').set({ roles: ['user', 'admin'], status: 'active' });
  await db.doc('users/mo').set({ roles: ['user'], status: 'active' });
  await db.doc('enquiries/e2').set({ fromUid: 'amina', fromName: 'Amina', recipientUid: 'techmall', message: 'Is the phone in stock?', status: 'open', lastMessageAt: Timestamp.fromMillis(1000) });
  await call({ action: 'subscribe', subscription: sub(1) }, 'boss');
  await call({ action: 'subscribe', subscription: sub(2) }, 'amina');

  const first = await call({ action: 'notify', enquiryId: 'e2' }, 'amina');
  expect(first.body.sent).toBe(1);
  expect(send.mock.calls[0][0]).toEqual(sub(1));

  expect((await call({ action: 'notify', enquiryId: 'e2' }, 'mo')).status).toBe(403);
  await db.doc('enquiries/e2/messages/m1').set({ senderUid: 'boss', body: 'Yes, in stock', createdAt: Timestamp.fromMillis(2000) });
  await db.doc('enquiries/e2').update({ lastMessageAt: Timestamp.fromMillis(2000), status: 'responded' });
  const reply = await call({ action: 'notify', enquiryId: 'e2' }, 'boss');
  expect(reply.body.sent).toBe(1);
  expect(JSON.parse(send.mock.calls[1][1] as string)).toMatchObject({ title: 'TechMtaani replied', body: 'Yes, in stock' });
});
