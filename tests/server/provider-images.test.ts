/** Shop logo and photos endpoint against the Firestore emulator, with a fake blob store. */
import { beforeEach, expect, test, vi } from 'vitest';
import { adminDb } from '../../server/firebaseAdmin.js';
import { handleProviderImages, MAX_SHOP_PHOTOS, type ProviderImageDeps } from '../../server/providers/images.js';

const db = adminDb();
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-techmall';
const blob = { put: vi.fn(async (path: string) => `https://blob.example/${path}`), del: vi.fn(async () => undefined) };
const deps: ProviderImageDeps = { db, blob, verify: async (token) => ({ uid: token }) };
const png = () => new Blob([new Uint8Array([137, 80, 78, 71, 1])], { type: 'image/png' });
function post(token: string, kind: string, file: Blob = png()) {
  const form = new FormData();
  form.append('kind', kind);
  form.append('file', file, 'x');
  return new Request('http://x', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: form });
}
const del = (token: string, url: string) =>
  new Request('http://x', { method: 'DELETE', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ url }) });

beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  blob.put.mockClear();
  blob.del.mockClear();
  await db.doc('users/pat').set({ roles: ['user', 'provider'], status: 'active' });
  await db.doc('users/joe').set({ roles: ['user'], status: 'active' });
  await db.doc('providers/pat').set({ ownerUid: 'pat', displayName: 'Pat' });
});

test('a shop sets and replaces its logo, adds and removes photos', async () => {
  const first = (await handleProviderImages(post('pat', 'logo'), deps)).body.url as string;
  const second = (await handleProviderImages(post('pat', 'logo'), deps)).body.url as string;
  expect((await db.doc('providers/pat').get()).get('photoURL')).toBe(second);
  expect(blob.del).toHaveBeenCalledWith(first);

  const photo = (await handleProviderImages(post('pat', 'photo'), deps)).body.url as string;
  expect((await db.doc('providers/pat').get()).get('photoUrls')).toEqual([photo]);
  expect((await handleProviderImages(del('pat', photo), deps)).status).toBe(200);
  expect((await db.doc('providers/pat').get()).get('photoUrls')).toEqual([]);
});

test('only shop owners, only images, only their own files, at most the limit', async () => {
  expect((await handleProviderImages(post('joe', 'logo'), deps)).status).toBe(403);
  expect((await handleProviderImages(post('pat', 'logo', new Blob(['x'], { type: 'text/html' })), deps)).status).toBe(415);
  expect((await handleProviderImages(del('pat', 'https://blob.example/someone-else.png'), deps)).status).toBe(404);
  await db.doc('providers/pat').update({ photoUrls: Array.from({ length: MAX_SHOP_PHOTOS }, (_, i) => `u${i}`) });
  expect((await handleProviderImages(post('pat', 'photo'), deps)).status).toBe(409);
});

test('a gadget seller has a logo too, and a business that does both keeps both profiles in step', async () => {
  await db.doc('users/sue').set({ roles: ['user', 'seller'], status: 'active' });
  await db.doc('sellers/sue').set({ ownerUid: 'sue', displayName: 'Sue Gadgets' });
  const logo = (await handleProviderImages(post('sue', 'logo'), deps)).body.url as string;
  expect((await db.doc('sellers/sue').get()).get('photoURL')).toBe(logo);

  await db.doc('users/pat').update({ roles: ['user', 'provider', 'seller'] });
  await db.doc('sellers/pat').set({ ownerUid: 'pat', displayName: 'Pat' });
  const photo = (await handleProviderImages(post('pat', 'photo'), deps)).body.url as string;
  expect((await db.doc('providers/pat').get()).get('photoUrls')).toEqual([photo]);
  expect((await db.doc('sellers/pat').get()).get('photoUrls')).toEqual([photo]);
  expect((await handleProviderImages(del('pat', photo), deps)).status).toBe(200);
  expect((await db.doc('sellers/pat').get()).get('photoUrls')).toEqual([]);
});

test("a shop can never delete files outside its own folder, even if it points its photos at them", async () => {
  // The owner's app can write photoURL / photoUrls directly, so it could point them at
  // someone else's file (another shop's logo, a product photo) and then ask to remove it.
  const other = 'https://store.public.blob.vercel-storage.com/listings/seed-1/photo.jpg';
  const stranger = 'https://store.public.blob.vercel-storage.com/providers/joe/logo-1.png';
  await db.doc('providers/pat').update({ photoURL: stranger, photoUrls: [other] });

  expect((await handleProviderImages(del('pat', other), deps)).status).toBe(200);
  expect((await handleProviderImages(del('pat', stranger), deps)).status).toBe(200);
  expect(blob.del).not.toHaveBeenCalled();

  // Replacing the logo does not delete the old (foreign) one either.
  await db.doc('providers/pat').update({ photoURL: stranger });
  await handleProviderImages(post('pat', 'logo'), deps);
  expect(blob.del).not.toHaveBeenCalled();
});
