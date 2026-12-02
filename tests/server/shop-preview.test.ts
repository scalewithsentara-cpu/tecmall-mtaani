/** Shop link previews against the Firestore emulator. */
import { beforeEach, expect, test } from 'vitest';
import { adminDb } from '../../server/firebaseAdmin.js';
import { DEFAULT_IMAGE, findShopMeta } from '../../server/shops/preview.js';

const db = adminDb();
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-techmall';
const shop = (extra = {}) => ({
  ownerUid: 'pat', displayName: 'Ytech', headline: 'Laptop and phone repairs', published: true,
  moderation: { status: 'ok' }, verification: { status: 'unverified' }, location: { area: 'Ruiru', city: 'Kiambu' }, ...extra,
});

beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await db.doc('shopLinks/ytech').set({ ownerUid: 'pat', createdAt: new Date() });
});

test('a shop link previews the shop: name, what it does, area and first photo', async () => {
  await db.doc('providers/pat').set(shop({ photoURL: 'https://b/logo.png', photoUrls: ['https://b/front.jpg'] }));
  expect(await findShopMeta({ slug: 'YTech' }, db)).toEqual({
    title: 'Ytech · TechMtaani',
    description: 'Laptop and phone repairs. Ruiru, Kiambu. Call, WhatsApp or send an enquiry on TechMtaani.',
    image: 'https://b/front.jpg',
    url: 'https://techmtaani.online/ytech',
  });
});

test('logo, then the site image, when there are no photos; verified shops get a tick', async () => {
  await db.doc('providers/pat').set(shop({ photoURL: 'https://b/logo.png', verification: { status: 'verified' } }));
  const meta = await findShopMeta({ slug: 'ytech' }, db);
  expect(meta?.image).toBe('https://b/logo.png');
  expect(meta?.title).toBe('Ytech ✓ · TechMtaani');
  await db.doc('providers/pat').set(shop());
  expect((await findShopMeta({ providerId: 'pat' }, db))?.image).toBe(DEFAULT_IMAGE);
});

test('a seller-only business previews its Marketplace page', async () => {
  await db.doc('sellers/pat').set(shop({ headline: 'Phones and accessories' }));
  expect((await findShopMeta({ slug: 'ytech' }, db))?.description).toMatch(/^Phones and accessories/);
  expect((await findShopMeta({ sellerId: 'pat' }, db))?.url).toBe('https://techmtaani.online/marketplace/seller/pat');
});

test('hidden, removed, sample or unknown shops show nothing', async () => {
  await db.doc('providers/pat').set(shop({ published: false }));
  expect(await findShopMeta({ slug: 'ytech' }, db)).toBeNull();
  await db.doc('providers/pat').set(shop({ moderation: { status: 'removed' } }));
  expect(await findShopMeta({ slug: 'ytech' }, db)).toBeNull();
  await db.doc('providers/seed-x').set(shop({ seed: true }));
  expect(await findShopMeta({ providerId: 'seed-x' }, db)).toBeNull();
  expect(await findShopMeta({ slug: 'nobody' }, db)).toBeNull();
  expect(await findShopMeta({ slug: 'admin' }, db)).toBeNull();
});
