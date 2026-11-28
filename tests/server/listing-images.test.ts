/** Product photo endpoint against the Firestore emulator, with a fake blob store. */
import { beforeEach, expect, test, vi } from 'vitest';
import { adminDb } from '../../server/firebaseAdmin.js';
import { handleListingImages, type ImageDeps } from '../../server/listings/images.js';

const db = adminDb();
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-techmall';

const blob = { put: vi.fn(async (path: string) => `https://blob.example/${path}`), del: vi.fn(async () => undefined) };
const deps: ImageDeps = { db, blob, verify: async (token) => ({ uid: token }) };

function post(token: string, listingId: string, file: Blob) {
  const form = new FormData();
  form.append('listingId', listingId);
  form.append('file', file, 'x');
  return new Request('http://x/api/listing-images', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: form });
}
const png = () => new Blob([new Uint8Array([137, 80, 78, 71, 1, 2, 3])], { type: 'image/png' });

beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  blob.put.mockClear();
  blob.del.mockClear();
  await db.doc('users/boss').set({ roles: ['user', 'admin'], status: 'active' });
  await db.doc('users/joe').set({ roles: ['user'], status: 'active' });
  await db.doc('listings/l1').set({ title: 'Phone', status: 'active' });
});

test('an admin adds and removes a photo, with audit entries', async () => {
  const added = await handleListingImages(post('boss', 'l1', png()), deps);
  expect(added.status).toBe(200);
  const url = added.body.url as string;
  expect(url).toMatch(/^https:\/\/blob\.example\/listings\/l1\/.+\.png$/);
  expect((await db.doc('listings/l1').get()).get('imageUrls')).toEqual([url]);

  const removed = await handleListingImages(
    new Request('http://x', { method: 'DELETE', headers: { authorization: 'Bearer boss', 'content-type': 'application/json' }, body: JSON.stringify({ listingId: 'l1', url }) }),
    deps,
  );
  expect(removed.status).toBe(200);
  expect(blob.del).toHaveBeenCalledWith(url);
  expect((await db.doc('listings/l1').get()).get('imageUrls')).toEqual([]);

  const logs = await db.collection('auditLogs').where('targetPath', '==', 'listings/l1').get();
  expect(logs.docs.map((d) => d.get('action')).sort()).toEqual(['listing.image.add', 'listing.image.remove']);
});

test('non-admins and anonymous callers are refused', async () => {
  expect((await handleListingImages(post('joe', 'l1', png()), deps)).status).toBe(403);
  const noToken = new Request('http://x', { method: 'POST', body: new FormData() });
  expect((await handleListingImages(noToken, deps)).status).toBe(401);
  expect(blob.put).not.toHaveBeenCalled();
});

test('rejects non-images, missing products and URLs the product does not use', async () => {
  expect((await handleListingImages(post('boss', 'l1', new Blob(['hi'], { type: 'text/html' })), deps)).status).toBe(415);
  expect((await handleListingImages(post('boss', 'nope', png()), deps)).status).toBe(404);
  const del = await handleListingImages(
    new Request('http://x', { method: 'DELETE', headers: { authorization: 'Bearer boss' }, body: JSON.stringify({ listingId: 'l1', url: 'https://blob.example/other' }) }),
    deps,
  );
  expect(del.status).toBe(404);
  expect(blob.del).not.toHaveBeenCalled();
});

test("a seller changes photos of their own products only, without audit entries", async () => {
  await db.doc('users/sam').set({ roles: ['user', 'seller'], status: 'active' });
  await db.doc('listings/mine').set({ title: 'Laptop', status: 'active', ownerUid: 'sam' });
  const added = await handleListingImages(post('sam', 'mine', png()), deps);
  expect(added.status).toBe(200);
  expect((await db.doc('listings/mine').get()).get('imageUrls')).toEqual([added.body.url]);
  expect((await db.collection('auditLogs').get()).size).toBe(0);

  // Someone else's product (l1 has no owner match).
  expect((await handleListingImages(post('sam', 'l1', png()), deps)).status).toBe(403);
  const del = await handleListingImages(
    new Request('http://x', { method: 'DELETE', headers: { authorization: 'Bearer sam' }, body: JSON.stringify({ listingId: 'l1', url: 'https://blob.example/x' }) }),
    deps,
  );
  expect(del.status).toBe(403);
  expect(blob.put).toHaveBeenCalledTimes(1);

  // A suspended seller is refused.
  await db.doc('users/sam').update({ status: 'suspended' });
  expect((await handleListingImages(post('sam', 'mine', png()), deps)).status).toBe(403);
});
