/** Sample catalog seeding against the Firestore emulator (npm run test:emulators). */
import { beforeAll, expect, test } from 'vitest';
import { adminDb } from '../../server/firebaseAdmin.js';
import { SEED_VERSION, seedDocuments, writeSeed } from '../../server/seed/seed.js';

const db = adminDb();
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-techmall';

beforeAll(async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run with npm run test:emulators');
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
});

test('writes the sample catalog once, then does nothing', async () => {
  const expected = seedDocuments().size;
  expect(await writeSeed(db)).toEqual({ written: expected, version: SEED_VERSION });

  const listings = await db.collection('listings').where('status', '==', 'active').where('moderation.status', '==', 'ok').get();
  expect(listings.size).toBeGreaterThan(40);
  const providers = await db.collection('providers').where('published', '==', true).where('moderation.status', '==', 'ok').get();
  expect(providers.size).toBeGreaterThanOrEqual(10);
  expect((await db.doc('sellers/techmall').get()).get('displayName')).toBe('TechMtaani');

  expect(await writeSeed(db)).toEqual({ written: 0, version: SEED_VERSION });
});
