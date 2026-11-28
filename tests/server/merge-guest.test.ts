/** Guest → account merge against the Firestore emulator. */
import { beforeEach, expect, test, vi } from 'vitest';
import { adminDb } from '../../server/firebaseAdmin.js';
import { handleMergeGuest, type MergeDeps } from '../../server/account/mergeGuest.js';

const db = adminDb();
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-techmall';
const deleteUser = vi.fn(async () => undefined);
// Test tokens: "anon:<uid>" is a guest, anything else a signed-in account.
const deps: MergeDeps = {
  db,
  deleteUser,
  verify: async (t) => (t.startsWith('anon:') ? { uid: t.slice(5), firebase: { sign_in_provider: 'anonymous' } } : { uid: t, firebase: { sign_in_provider: 'password' } }),
};
const req = (token: string, guestToken: unknown) =>
  new Request('http://x/api/merge-guest', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ guestToken }) });

beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  deleteUser.mockClear();
  await db.doc('users/g1').set({ roles: ['user'], status: 'active' });
  await db.doc('enquiries/e1').set({ fromUid: 'g1', recipientUid: 'shop', message: 'hi' });
  await db.doc('enquiries/e1/messages/m1').set({ senderUid: 'g1', body: 'still there?' });
  await db.doc('enquiries/e1/messages/m2').set({ senderUid: 'shop', body: 'yes' });
  await db.doc('enquiries/e2').set({ fromUid: 'someone', recipientUid: 'shop', message: 'x' });
  await db.doc('diagnosticSessions/d1').set({ uid: 'g1', problem: 'p' });
});

test('moves the guest’s enquiries, messages and diagnoses, then removes the guest', async () => {
  const res = await handleMergeGuest(req('amina', 'anon:g1'), deps);
  expect(res.status).toBe(200);
  expect((await db.doc('enquiries/e1').get()).get('fromUid')).toBe('amina');
  expect((await db.doc('enquiries/e1/messages/m1').get()).get('senderUid')).toBe('amina');
  expect((await db.doc('enquiries/e1/messages/m2').get()).get('senderUid')).toBe('shop');
  expect((await db.doc('enquiries/e2').get()).get('fromUid')).toBe('someone');
  expect((await db.doc('diagnosticSessions/d1').get()).get('uid')).toBe('amina');
  expect((await db.doc('users/g1').get()).exists).toBe(false);
  expect(deleteUser).toHaveBeenCalledWith('g1');
});

test('refuses a non-guest source, a guest destination and missing tokens', async () => {
  expect((await handleMergeGuest(req('amina', 'bob'), deps)).status).toBe(403);
  expect((await handleMergeGuest(req('anon:x', 'anon:g1'), deps)).status).toBe(403);
  expect((await handleMergeGuest(req('amina', 42), deps)).status).toBe(401);
  expect((await db.doc('enquiries/e1').get()).get('fromUid')).toBe('g1');
});
