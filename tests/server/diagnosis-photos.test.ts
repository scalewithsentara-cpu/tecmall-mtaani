/** Diagnosis photo endpoint against the Firestore emulator, with a fake blob store. */
import { beforeEach, expect, test, vi } from 'vitest';
import { adminDb } from '../../server/firebaseAdmin.js';
import { handleDiagnosisPhotos, PHOTO_DAILY_LIMITS, type PhotoDeps } from '../../server/diagnostics/photos.js';

const db = adminDb();
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-techmall';

const blob = { put: vi.fn(async (path: string) => path), del: vi.fn(async () => undefined) };
// Tokens look like "uid" or "anon:uid" in these tests.
const deps: PhotoDeps = {
  db,
  blob,
  verify: async (token) => (token.startsWith('anon:') ? { uid: token.slice(5), anonymous: true } : { uid: token, anonymous: false }),
};

function post(token: string, sessionId: string, file: Blob = jpeg()) {
  const form = new FormData();
  form.append('sessionId', sessionId);
  form.append('file', file, 'x');
  return new Request('http://x/api/diagnosis-photos', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: form });
}
function remove(token: string, sessionId: string) {
  return new Request('http://x/api/diagnosis-photos', {
    method: 'DELETE',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId }),
  });
}
const jpeg = () => new Blob([new Uint8Array([255, 216, 255, 1, 2, 3])], { type: 'image/jpeg' });

beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  blob.put.mockClear();
  blob.del.mockClear();
  await db.doc('users/ann').set({ roles: ['user'], status: 'active' });
  await db.doc('users/guest').set({ roles: ['user'], status: 'active' });
  await db.doc('users/bad').set({ roles: ['user'], status: 'suspended' });
});

test('a guest uploads up to 3 photos into their own session folder', async () => {
  const paths: string[] = [];
  for (let i = 0; i < 3; i++) {
    const res = await handleDiagnosisPhotos(post('anon:guest', 's1'), deps);
    expect(res.status).toBe(200);
    paths.push(res.body.path as string);
  }
  for (const p of paths) expect(p).toMatch(/^diagnostics\/guest\/s1\/[0-9a-f-]{36}\.jpg$/);
  expect(new Set(paths).size).toBe(3);
  expect((await handleDiagnosisPhotos(post('anon:guest', 's1'), deps)).status).toBe(409);
  expect(blob.put).toHaveBeenCalledTimes(3);
});

test('refuses photos for an existing session, someone else’s session, bad files and suspended accounts', async () => {
  await db.doc('diagnosticSessions/done').set({ uid: 'ann', attachmentPaths: [] });
  expect((await handleDiagnosisPhotos(post('ann', 'done'), deps)).status).toBe(409);

  expect((await handleDiagnosisPhotos(post('ann', 'shared'), deps)).status).toBe(200);
  expect((await handleDiagnosisPhotos(post('anon:guest', 'shared'), deps)).status).toBe(403);

  expect((await handleDiagnosisPhotos(post('ann', 's2', new Blob(['<svg/>'], { type: 'image/svg+xml' })), deps)).status).toBe(415);
  expect((await handleDiagnosisPhotos(post('ann', 's2', new Blob([new Uint8Array(4 * 1024 * 1024 + 1)], { type: 'image/jpeg' })), deps)).status).toBe(413);
  expect((await handleDiagnosisPhotos(post('ann', '../x'), deps)).status).toBe(400);
  expect((await handleDiagnosisPhotos(post('bad', 's3'), deps)).status).toBe(403);
  const noToken = new Request('http://x', { method: 'POST', body: new FormData() });
  expect((await handleDiagnosisPhotos(noToken, deps)).status).toBe(401);
  expect(blob.put).toHaveBeenCalledTimes(1);
});

test('guests have a daily photo limit', async () => {
  for (let i = 0; i < PHOTO_DAILY_LIMITS.guest; i++) {
    expect((await handleDiagnosisPhotos(post('anon:guest', `d${Math.floor(i / 3)}`), deps)).status).toBe(200);
  }
  const over = await handleDiagnosisPhotos(post('anon:guest', 'dx'), deps);
  expect(over.status).toBe(429);
  expect(over.body.code).toBe('rate_limited');
});

test('a failed upload gives the slot back', async () => {
  blob.put.mockRejectedValueOnce(new Error('blob down'));
  await expect(handleDiagnosisPhotos(post('ann', 's4'), deps)).rejects.toThrow('blob down');
  expect((await db.doc('rateLimits/diagphotos_s4').get()).get('count')).toBe(0);
});

test('the owner deletes their session photos; others cannot', async () => {
  const a = (await handleDiagnosisPhotos(post('ann', 's5'), deps)).body.path as string;
  const b = (await handleDiagnosisPhotos(post('ann', 's5'), deps)).body.path as string;
  await db.doc('diagnosticSessions/s5').set({ uid: 'ann', attachmentPaths: [a, b, 'diagnostics/other/s5/evil.jpg'] });

  expect((await handleDiagnosisPhotos(remove('anon:guest', 's5'), deps)).status).toBe(404);
  expect(blob.del).not.toHaveBeenCalled();

  const res = await handleDiagnosisPhotos(remove('ann', 's5'), deps);
  expect(res.status).toBe(200);
  expect(blob.del).toHaveBeenCalledWith([a, b]);
});
