import { describe, expect, test, vi } from 'vitest';
import type { Firestore } from 'firebase-admin/firestore';
import { handleDiagnose, limitsFromEnv } from '../../server/diagnostics/handler.js';

const wiring = (verify = vi.fn(async () => ({ uid: 'u1', anonymous: true }))) => ({
  verify,
  deps: { db: {} as Firestore, model: { id: 'm', generate: vi.fn() }, loadImage: vi.fn() },
});

const post = (body: unknown, token: string | null = 'tok') =>
  new Request('http://x/api/diagnose', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

describe('handleDiagnose', () => {
  test('503 not_configured when the server has no Gemini key or Firebase credentials', async () => {
    const res = await handleDiagnose(post({ sessionId: 'a' }), null);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ ok: false, code: 'not_configured' });
  });

  test('401 without a token or with a bad one', async () => {
    expect((await handleDiagnose(post({ sessionId: 'a' }, null), wiring())).status).toBe(401);
    const bad = wiring(vi.fn(async () => Promise.reject(new Error('expired'))));
    expect((await handleDiagnose(post({ sessionId: 'a' }), bad)).status).toBe(401);
  });

  test('400 for a missing or malformed session id', async () => {
    expect((await handleDiagnose(post('not json'), wiring())).status).toBe(400);
    expect((await handleDiagnose(post({}), wiring())).status).toBe(400);
    expect((await handleDiagnose(post({ sessionId: '../../users/x' }), wiring())).status).toBe(400);
  });

  test('only POST', async () => {
    const res = await handleDiagnose(new Request('http://x/api/diagnose'), wiring());
    expect(res.status).toBe(405);
  });
});

describe('limitsFromEnv', () => {
  test('reads overrides and ignores junk', () => {
    process.env.DIAGNOSE_GUEST_DAILY_LIMIT = '7';
    process.env.DIAGNOSE_USER_DAILY_LIMIT = 'lots';
    const l = limitsFromEnv();
    expect(l.guestPerDay).toBe(7);
    expect(l.userPerDay).toBe(10);
    delete process.env.DIAGNOSE_GUEST_DAILY_LIMIT;
    delete process.env.DIAGNOSE_USER_DAILY_LIMIT;
  });
});
