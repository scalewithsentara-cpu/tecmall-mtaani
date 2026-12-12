/** Instant replies to enquiries against the Firestore emulator, with a fake AI model. */
import { beforeEach, expect, test, vi } from 'vitest';
import { Timestamp } from 'firebase-admin/firestore';
import { adminDb } from '../../server/firebaseAdmin.js';
import { handlePush, type PushDeps } from '../../server/push/push.js';
import { autoReply, type ReplyModel } from '../../server/enquiries/autoReply.js';

const db = adminDb();
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-techmall';
const NOW = new Date('2026-12-14T07:00:00Z'); // Monday 10:00 in Nairobi
const generate = vi.fn<ReplyModel['generate']>();
const model: ReplyModel = { id: 'fake', generate };

const messages = async (id = 'e1') => (await db.collection(`enquiries/${id}/messages`).get()).docs.map((d) => d.data());
const enquiry = (id = 'e1') => db.doc(`enquiries/${id}`).get();

beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  generate.mockReset();
  await db.doc('sellers/sam').set({ displayName: 'YTech', hours: { mon: '08:00-18:00' }, offers: ['sales'], delivery: true });
  await db.doc('listings/p1').set({ ownerUid: 'sam', title: 'Samsung A15', price: { amount: 18500, currency: 'KES' }, availability: 'in_stock', status: 'active' });
  await db.doc('enquiries/e1').set({
    fromUid: 'amina', fromName: 'Amina W', recipientUid: 'sam', target: { type: 'listing', id: 'p1' },
    subject: 'Samsung A15', message: 'Is it still available? Do you deliver to Ruiru?', status: 'open',
    createdAt: Timestamp.fromDate(new Date(NOW.getTime() - 5000)), lastMessageAt: Timestamp.fromDate(NOW),
  });
});

test('without AI: a note with hours and the listed price, sent once, enquiry still waiting for the shop', async () => {
  expect(await autoReply(db, await enquiry(), { now: NOW })).toBe('note');
  expect(await autoReply(db, await enquiry(), { now: NOW })).toBe('skipped');
  const msgs = await messages();
  expect(msgs).toHaveLength(1);
  expect(msgs[0]).toMatchObject({ senderUid: 'sam', auto: true });
  expect(msgs[0].body).toContain('YTech is open now until 6 PM.');
  expect(msgs[0].body).toContain('listed at KES 18,500');
  const e = await enquiry();
  expect(e.get('status')).toBe('open');
  expect(e.get('shopRepliedAt')).toBeUndefined();
  expect((await db.doc('autoReplies/e1').get()).get('kind')).toBe('note');
});

test('with AI: answers from the facts and adds the follow-up line', async () => {
  generate.mockResolvedValue(JSON.stringify({ reply: 'Hi Amina, yes, the Samsung A15 is marked in stock at KES 18,500, and YTech offers delivery.', lang: 'en' }));
  expect(await autoReply(db, await enquiry(), { now: NOW, model })).toBe('ai');
  const [prompt] = [generate.mock.calls[0][1]];
  expect(prompt).toContain('Samsung A15 | KES 18,500');
  expect(prompt).toContain('Delivery: offers delivery');
  const [m] = await messages();
  expect(m.body).toMatch(/^Hi Amina, yes/);
  expect(m.body).toContain('YTech will reply to you here personally');
});

test('an AI reply with a made-up price is thrown away for the note', async () => {
  generate.mockResolvedValue(JSON.stringify({ reply: 'You can have it for KES 15,000 today.', lang: 'en' }));
  expect(await autoReply(db, await enquiry(), { now: NOW, model })).toBe('note');
  expect((await messages())[0].body).not.toContain('15,000');
});

test('AI failure falls back to the note', async () => {
  generate.mockRejectedValue(new Error('503 overloaded'));
  expect(await autoReply(db, await enquiry(), { now: NOW, model })).toBe('note');
});

test('prices off: no price reaches the AI or the note', async () => {
  await db.doc('providers/sam/private/autoReply').set({ enabled: true, ai: true, prices: false, faq: 'Warranty: 3 months.' });
  generate.mockResolvedValue(JSON.stringify({ reply: 'It is marked in stock. Warranty is 3 months.', lang: 'en' }));
  expect(await autoReply(db, await enquiry(), { now: NOW, model })).toBe('ai');
  expect(generate.mock.calls[0][1]).not.toContain('18,500');
  expect(generate.mock.calls[0][1]).toContain('Warranty: 3 months.');
});

test('turned off, old enquiries and sample shops get nothing', async () => {
  await db.doc('providers/sam/private/autoReply').set({ enabled: false });
  expect(await autoReply(db, await enquiry(), { now: NOW })).toBe('off');
  expect(await messages()).toHaveLength(0);

  await db.doc('enquiries/old').set({ fromUid: 'amina', recipientUid: 'pat', message: 'Hi', status: 'open', createdAt: Timestamp.fromMillis(NOW.getTime() - 60 * 60 * 1000) });
  expect(await autoReply(db, await enquiry('old'), { now: NOW })).toBe('skipped');
  await db.doc('enquiries/seed').set({ fromUid: 'amina', recipientUid: 'seed-shop-1', message: 'Hi', status: 'open', createdAt: Timestamp.fromDate(NOW) });
  expect(await autoReply(db, await enquiry('seed'), { now: NOW })).toBe('skipped');
});

test("TechMtaani's own store answers as TechMtaani", async () => {
  await db.doc('listings/t1').set({ ownerUid: 'techmall', title: 'Oraimo charger', price: { amount: 1200, currency: 'KES' }, status: 'active' });
  await db.doc('enquiries/s1').set({ fromUid: 'amina', fromName: 'Amina', recipientUid: 'techmall', target: { type: 'listing', id: 't1' }, message: 'Price?', status: 'open', createdAt: Timestamp.fromDate(NOW) });
  expect(await autoReply(db, await enquiry('s1'), { now: NOW })).toBe('note');
  const [m] = await messages('s1');
  expect(m).toMatchObject({ senderUid: 'techmall', auto: true });
  expect(m.body).toContain('thanks for your message to TechMtaani');
  expect(m.body).toContain('KES 1,200');
});

test('the first-message alert also sends the instant reply; later messages do not', async () => {
  const deps: PushDeps = { db, send: async () => ({ statusCode: 201 }), generateKeys: () => ({ publicKey: 'P', privateKey: 'K' }), verify: async (t) => ({ uid: t }), replyModel: null };
  await db.doc('enquiries/e1').update({ createdAt: Timestamp.now() });
  const call = () => handlePush(new Request('http://x', { method: 'POST', headers: { authorization: 'Bearer amina' }, body: JSON.stringify({ action: 'notify', enquiryId: 'e1' }) }), deps);
  expect((await call()).body.autoReply).toBe('note');
  await db.doc('enquiries/e1/messages/m2').set({ senderUid: 'amina', body: 'Thanks', createdAt: Timestamp.now() });
  await db.doc('enquiries/e1').update({ lastMessageAt: Timestamp.now() });
  expect((await call()).body.autoReply).toBeUndefined();
  expect(await messages()).toHaveLength(2);
});
