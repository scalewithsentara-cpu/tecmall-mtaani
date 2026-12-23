/** Sharing an answer with a public link, against the Firestore emulator. */
import { beforeEach, expect, test } from 'vitest';
import { adminDb } from '../../server/firebaseAdmin.js';
import { handleShare } from '../../server/diagnostics/share.js';
import { findAnswerMeta } from '../../server/shops/preview.js';
import { isShareId } from '../../shared/sharedAnswers.js';

const db = adminDb();
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-techmall';
const wiring = { db, verify: async (uid: string) => ({ uid, anonymous: true }) };
const call = async (method: 'PUT' | 'DELETE', uid: string, sessionId = 's1') => {
  const res = await handleShare(
    new Request('http://x/api/diagnose', { method, headers: { authorization: `Bearer ${uid}` }, body: JSON.stringify({ sessionId }) }),
    wiring,
  );
  return { status: res.status, body: (await res.json()) as { shareId?: string } };
};

const result = {
  model: 'claude', inScope: true, intent: 'health', verdict: 'watch', findings: [{ title: 'Battery', status: 'watch', detail: '76%' }],
  considerReplacing: false, summary: 'The battery is worn but usable.', possibleCauses: [], steps: [], safetyWarning: null,
  followUpQuestions: ['Is it for your work at Kamau Traders?'], recommendProfessional: false, suggestedServiceCategoryIds: [],
  confidence: 'high', disclaimer: 'Guidance only.', analysedAt: new Date(),
};
const session = (extra = {}) => ({
  uid: 'alice', device: { categoryId: 'phone', brand: 'Apple', model: 'iPhone 12', description: 'my secret note' },
  problem: 'Call me on 0700000000', attachmentPaths: ['diagnostics/alice/s1/1.jpg'], locale: 'en-KE', status: 'completed', result, ...extra,
});

beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await db.doc('users/alice').set({ status: 'active' });
  await db.doc('users/mo').set({ status: 'active' });
  await db.doc('diagnosticSessions/s1').set(session());
});

test('makes one link, with the gadget and answer but nothing about the person', async () => {
  const first = await call('PUT', 'alice');
  expect(first.status).toBe(200);
  const id = first.body.shareId!;
  expect(isShareId(id)).toBe(true);
  expect((await call('PUT', 'alice')).body.shareId).toBe(id);

  const shared = (await db.doc(`sharedAnswers/${id}`).get()).data()!;
  expect(Object.keys(shared).sort()).toEqual(['createdAt', 'device', 'locale', 'result']);
  expect(shared.device).toEqual({ categoryId: 'phone', brand: 'Apple', model: 'iPhone 12' });
  expect(shared.result.summary).toBe(result.summary);
  expect(JSON.stringify(shared)).not.toMatch(/alice|s1|0700000000|secret|Kamau|claude/);
});

test('the link preview shows the gadget and the answer, until sharing stops', async () => {
  const id = (await call('PUT', 'alice')).body.shareId!;
  expect(await findAnswerMeta(id, db)).toMatchObject({
    title: 'Apple iPhone 12 · Answer from TechMtaani',
    description: result.summary,
    url: `https://techmtaani.online/a/${id}`,
  });
  expect((await call('DELETE', 'alice')).status).toBe(200);
  expect(await findAnswerMeta(id, db)).toBeNull();
  expect((await db.doc('diagnosticSessions/s1').get()).get('shareId')).toBeUndefined();
  // Sharing again makes a new link, so the old one stays dead.
  expect((await call('PUT', 'alice')).body.shareId).not.toBe(id);
});

test("nobody can share or stop sharing someone else's answer", async () => {
  expect((await call('PUT', 'mo')).status).toBe(404);
  const id = (await call('PUT', 'alice')).body.shareId!;
  expect((await call('DELETE', 'mo')).status).toBe(404);
  expect((await db.doc(`sharedAnswers/${id}`).get()).exists).toBe(true);
});

test('only finished gadget answers from active accounts can be shared', async () => {
  await db.doc('diagnosticSessions/s2').set(session({ status: 'analysing', result: null }));
  await db.doc('diagnosticSessions/s3').set(session({ result: { ...result, inScope: false } }));
  expect((await call('PUT', 'alice', 's2')).status).toBe(404);
  expect((await call('PUT', 'alice', 's3')).status).toBe(404);
  await db.doc('users/alice').update({ status: 'suspended' });
  expect((await call('PUT', 'alice')).status).toBe(404);
  // They can still take a link down.
  expect((await call('DELETE', 'alice')).status).toBe(200);
});

test('an answer from before other kinds of question existed can be shared', async () => {
  const { intent, verdict, findings, considerReplacing, ...old } = result;
  await db.doc('diagnosticSessions/s1').set(session({ result: old }));
  const id = (await call('PUT', 'alice')).body.shareId!;
  expect((await db.doc(`sharedAnswers/${id}`).get()).get('result.intent')).toBe('problem');
});

test('needs a sign-in', async () => {
  const res = await handleShare(new Request('http://x/api/diagnose', { method: 'PUT', body: '{}' }), wiring);
  expect(res.status).toBe(401);
});
