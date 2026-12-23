/**
 * Smart Diagnostics server flow against the Firebase emulators (Auth, Firestore, Storage).
 * Run with: npm run test:emulators   (needs Java; installs firebase-tools via tests/rules)
 */
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { Timestamp } from 'firebase-admin/firestore';
import { adminBucket, adminDb } from '../../server/firebaseAdmin.js';
import { runDiagnosis, type Deps } from '../../server/diagnostics/service.js';
import { handleDiagnose } from '../../server/diagnostics/handler.js';
import type { DiagnoseModel } from '../../server/diagnostics/model.js';

const PROJECT = 'demo-techmall';
process.env.FIREBASE_PROJECT_ID ||= PROJECT;
process.env.FIREBASE_STORAGE_BUCKET ||= `${PROJECT}.appspot.com`;

const db = adminDb();
const bucket = adminBucket();

const answer = {
  inScope: true,
  summary: 'Most likely lint in the charging port, but I cannot be certain.',
  possibleCauses: [{ title: 'Lint in port', likelihood: 'medium', kind: 'hardware', explanation: 'Common in pockets.' }],
  steps: [{ text: 'Try another cable.', risk: 'safe' }],
  safetyWarning: null,
  followUpQuestions: ['Does it charge when switched off?'],
  recommendProfessional: false,
  suggestedServiceCategoryIds: ['charging-port-repair'],
  confidence: 'medium',
};

function fakeModel(reply: string | (() => Promise<string>) = JSON.stringify(answer)) {
  const generate = vi.fn(typeof reply === 'string' ? async () => reply : reply);
  return { model: { id: 'fake-model', generate } as DiagnoseModel, generate };
}

function deps(model: DiagnoseModel, extra: Partial<Deps> = {}): Deps {
  return {
    db,
    model,
    loadImage: async (path) => {
      const file = bucket.file(path);
      const [exists] = await file.exists();
      if (!exists) return null;
      const [meta] = await file.getMetadata();
      const [data] = await file.download();
      return { mimeType: String(meta.contentType), data };
    },
    limits: { guestPerDay: 3, userPerDay: 10, globalPerDay: 1000 },
    ...extra,
  };
}

async function clearFirestore() {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, {
    method: 'DELETE',
  });
}

async function seedSession(id: string, data: Record<string, unknown> = {}) {
  await db.doc(`diagnosticSessions/${id}`).set({
    uid: 'alice',
    device: { categoryId: 'phone', brand: 'Tecno', model: 'Spark 20', description: null },
    problem: 'My phone stopped charging yesterday. The cable wiggles.',
    attachmentPaths: [],
    locale: 'en-KE',
    status: 'submitted',
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
    ...data,
  });
}

const alice = { uid: 'alice', anonymous: true };

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run with npm run test:emulators');
});

beforeEach(async () => {
  await clearFirestore();
  await db.doc('users/alice').set({ roles: ['user'], status: 'active' });
  await db.doc('users/mo').set({ roles: ['user'], status: 'active' });
});

describe('runDiagnosis', () => {
  test('analyses text and a photo, stores a checked result and schedules the follow-up', async () => {
    const path = 'diagnostics/alice/s1/1.jpg';
    await bucket.file(path).save(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), { contentType: 'image/jpeg' });
    await seedSession('s1', { attachmentPaths: [path] });
    const { model, generate } = fakeModel();

    const out = await runDiagnosis(deps(model), alice, 's1');
    expect(out).toEqual({ ok: true, status: 'completed' });

    const req = (generate.mock.calls[0] as unknown as [import('../../server/diagnostics/model.js').ModelRequest])[0];
    expect(req.images).toHaveLength(1);
    expect(req.images[0].mimeType).toBe('image/jpeg');
    expect(req.text).toContain('Tecno');

    const s = (await db.doc('diagnosticSessions/s1').get()).data()!;
    expect(s.status).toBe('completed');
    expect(s.result.model).toBe('fake-model');
    expect(s.result.confidence).toBe('medium');
    expect(s.result.disclaimer).toMatch(/not a definitive technical assessment/);
    expect(s.result.analysedAt).toBeInstanceOf(Timestamp);
    const hours = (s.followUpAt.toMillis() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(23);
    expect(hours).toBeLessThan(25);
  });

  test('a health question gets a verdict and no "did it solve it?" follow-up', async () => {
    await seedSession('h1', { intent: 'health', problem: 'Battery health: 76%' });
    const { model, generate } = fakeModel(
      JSON.stringify({ ...answer, intent: 'health', verdict: 'watch', possibleCauses: [], findings: [{ title: 'Battery', status: 'watch', detail: 'Worn.' }] }),
    );
    expect((await runDiagnosis(deps(model), alice, 'h1')).ok).toBe(true);
    expect((generate.mock.calls[0] as unknown as [{ text: string }])[0].text).toContain('Kind of question picked: health');
    const s = (await db.doc('diagnosticSessions/h1').get()).data()!;
    expect(s.result).toMatchObject({ intent: 'health', verdict: 'watch', confidence: 'medium' });
    expect(s.followUpAt).toBeUndefined();
  });

  test("someone else's session looks like a missing one and is untouched", async () => {
    await seedSession('s1');
    const { model, generate } = fakeModel();
    const out = await runDiagnosis(deps(model), { uid: 'mo', anonymous: false }, 's1');
    expect(out).toMatchObject({ ok: false, code: 'not_found', httpStatus: 404 });
    expect(generate).not.toHaveBeenCalled();
    expect((await db.doc('diagnosticSessions/s1').get()).get('status')).toBe('submitted');
  });

  test('a completed session is not analysed (or paid for) twice', async () => {
    await seedSession('s1');
    const { model, generate } = fakeModel();
    await runDiagnosis(deps(model), alice, 's1');
    await runDiagnosis(deps(model), alice, 's1');
    expect(generate).toHaveBeenCalledTimes(1);
  });

  test('a session already being analysed is refused, unless it went stale', async () => {
    const { model } = fakeModel();
    await seedSession('s1', { status: 'analysing', updatedAt: Timestamp.now() });
    expect(await runDiagnosis(deps(model), alice, 's1')).toMatchObject({ code: 'in_progress', httpStatus: 409 });

    await seedSession('s2', { status: 'analysing', updatedAt: Timestamp.fromMillis(Date.now() - 10 * 60_000) });
    expect(await runDiagnosis(deps(model), alice, 's2')).toEqual({ ok: true, status: 'completed' });
  });

  test('guests get a daily limit; failed sessions can be retried', async () => {
    const { model } = fakeModel();
    for (const id of ['a', 'b', 'c', 'd']) await seedSession(id);
    for (const id of ['a', 'b', 'c']) expect((await runDiagnosis(deps(model), alice, id)).ok).toBe(true);
    expect(await runDiagnosis(deps(model), alice, 'd')).toMatchObject({ code: 'rate_limited', httpStatus: 429 });
    expect((await db.doc('diagnosticSessions/d').get()).get('status')).toBe('submitted');

    // A signed-up account has a higher limit.
    expect((await runDiagnosis(deps(model), { uid: 'alice', anonymous: false }, 'd')).ok).toBe(true);
  });

  test('global daily cap protects the AI bill', async () => {
    const { model } = fakeModel();
    await seedSession('s1');
    const out = await runDiagnosis(deps(model, { limits: { guestPerDay: 3, userPerDay: 10, globalPerDay: 0 } }), alice, 's1');
    expect(out).toMatchObject({ code: 'busy', httpStatus: 503 });
  });

  test("attachments from another person's folder are refused before calling the model", async () => {
    await seedSession('s1', { attachmentPaths: ['diagnostics/mo/x/1.jpg'] });
    const { model, generate } = fakeModel();
    expect(await runDiagnosis(deps(model), alice, 's1')).toMatchObject({ code: 'bad_attachments' });
    expect(generate).not.toHaveBeenCalled();
    expect((await db.doc('diagnosticSessions/s1').get()).get('status')).toBe('failed');
  });

  test('a missing photo fails cleanly', async () => {
    await seedSession('s1', { attachmentPaths: ['diagnostics/alice/s1/gone.jpg'] });
    const { model } = fakeModel();
    expect(await runDiagnosis(deps(model), alice, 's1')).toMatchObject({ code: 'bad_attachments' });
  });

  test('garbage or errors from the model mark the session failed, and it can be retried', async () => {
    await seedSession('s1');
    const bad = fakeModel('I am not JSON');
    expect(await runDiagnosis(deps(bad.model), alice, 's1')).toMatchObject({ code: 'ai_failed', httpStatus: 502 });
    expect((await db.doc('diagnosticSessions/s1').get()).get('status')).toBe('failed');

    const throwing = fakeModel(async () => Promise.reject(new Error('quota')));
    expect(await runDiagnosis(deps(throwing.model), alice, 's1')).toMatchObject({ code: 'ai_failed' });

    // Failed tries are given back, so only the successful one counts against the quota.
    const quotaPath = `rateLimits/diagnose_alice_${new Date().toISOString().slice(0, 10)}`;
    expect((await db.doc(quotaPath).get()).get('count')).toBe(0);

    const good = fakeModel();
    expect(await runDiagnosis(deps(good.model), alice, 's1')).toEqual({ ok: true, status: 'completed' });
    expect((await db.doc(quotaPath).get()).get('count')).toBe(1);
  });

  test('suspended accounts cannot run analyses', async () => {
    await db.doc('users/alice').set({ roles: ['user'], status: 'suspended' });
    await seedSession('s1');
    const { model } = fakeModel();
    expect(await runDiagnosis(deps(model), alice, 's1')).toMatchObject({ code: 'suspended', httpStatus: 403 });
  });

  test('two taps at once run the model only once', async () => {
    await seedSession('s1');
    const { model, generate } = fakeModel();
    const results = await Promise.all([runDiagnosis(deps(model), alice, 's1'), runDiagnosis(deps(model), alice, 's1')]);
    expect(generate).toHaveBeenCalledTimes(1);
    // The loser either sees "in progress" or, if the winner already finished, "completed".
    for (const r of results) expect(r.ok || r.code === 'in_progress').toBe(true);
    const quota = await db.doc(`rateLimits/diagnose_alice_${new Date().toISOString().slice(0, 10)}`).get();
    expect(quota.get('count')).toBe(1);
  });
});

describe('POST /api/diagnose with real ID tokens', () => {
  async function anonymousToken(): Promise<{ uid: string; idToken: string }> {
    const res = await fetch(
      `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }) },
    );
    const body = (await res.json()) as { localId: string; idToken: string };
    return { uid: body.localId, idToken: body.idToken };
  }

  test('a guest completes a diagnosis end to end (fake AI, emulators only)', async () => {
    process.env.DIAGNOSE_FAKE_AI = 'true';
    const { uid, idToken } = await anonymousToken();
    await db.doc(`users/${uid}`).set({ roles: ['user'], status: 'active' });
    await seedSession('g1', { uid });

    const res = await handleDiagnose(
      new Request('http://x/api/diagnose', {
        method: 'POST',
        headers: { authorization: `Bearer ${idToken}`, 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: 'g1' }),
      }),
    );
    expect(res.status).toBe(200);
    const s = (await db.doc('diagnosticSessions/g1').get()).data()!;
    expect(s.status).toBe('completed');
    expect(s.result.model).toBe('fake-local-model');
    const quota = await db.collection('rateLimits').where('uid', '==', uid).get();
    expect(quota.docs[0].get('count')).toBe(1);
  });

  test('a forged token is refused', async () => {
    const res = await handleDiagnose(
      new Request('http://x/api/diagnose', {
        method: 'POST',
        headers: { authorization: 'Bearer not-a-token', 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: 'g1' }),
      }),
    );
    expect(res.status).toBe(401);
  });
});

describe('My Gadgets', () => {
  const health = { ...answer, intent: 'health', verdict: 'watch', findings: [], possibleCauses: [] };
  const gadget = { uid: 'alice', categoryId: 'phone', brand: 'Apple', model: 'iPhone 12', checks: [{ at: 1, battery: 90, verdict: 'good', sessionId: null }] };
  const run = async (reply: object) => {
    await db.doc('users/alice').set({ status: 'active', roles: ['user'] });
    await seedSession('h1', { intent: 'health', gadgetId: 'g1', battery: 76 });
    return runDiagnosis(deps(fakeModel(JSON.stringify(reply)).model), { uid: 'alice', anonymous: false }, 'h1');
  };

  test('a health answer is added to the saved gadget', async () => {
    await db.doc('gadgets/g1').set(gadget);
    expect(await run(health)).toMatchObject({ ok: true });
    const g = await db.doc('gadgets/g1').get();
    expect(g.get('checks')).toHaveLength(2);
    expect(g.get('checks')[1]).toMatchObject({ battery: 76, verdict: 'watch', sessionId: 'h1' });
    expect((g.get('nextCheckAt') as Timestamp).toMillis()).toBe(g.get('checks')[1].at + 30 * 86_400_000);
  });

  test("someone else's or a deleted gadget is left alone, and the answer still arrives", async () => {
    await db.doc('gadgets/g1').set({ ...gadget, uid: 'mo' });
    expect(await run(health)).toMatchObject({ ok: true });
    expect((await db.doc('gadgets/g1').get()).get('checks')).toHaveLength(1);
    await db.doc('gadgets/g1').delete();
    expect(await run(health)).toMatchObject({ ok: true });
    expect((await db.doc('gadgets/g1').get()).exists).toBe(false);
  });

  test('other kinds of question are not check-ups', async () => {
    await db.doc('gadgets/g1').set(gadget);
    expect(await run({ ...health, intent: 'meaning' })).toMatchObject({ ok: true });
    expect((await db.doc('gadgets/g1').get()).get('checks')).toHaveLength(1);
  });
});
