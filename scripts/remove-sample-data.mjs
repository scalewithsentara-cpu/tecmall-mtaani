/**
 * One-time removal of the sample (seed) data from the live Firebase project, run when
 * Vercel builds `main` (after sync-firebase-rules.mjs). Real businesses are never touched:
 * only documents whose id starts with "seed-" (and records pointing at those shops) go.
 *
 * Before deleting it saves a full copy in backups/{runId} (server-only: no client rule
 * matches it) and writes one auditLogs entry. config/cleanup records each finished step,
 * so later builds do nothing. Like the rules sync, it never fails the build.
 */

const tag = '[remove-sample-data]';

/** Steps the owner approved. Each runs once; add a step here to run it on the next build. */
const STEPS = ['sampleShops'];

const SEED = /^seed-/;

async function main() {
  if (process.env.VERCEL_ENV !== 'production') return console.log(tag, 'skipped: not a Vercel production build');
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return console.log(tag, 'skipped: FIREBASE_SERVICE_ACCOUNT is not set for the build');

  const sa = JSON.parse(raw);
  const { cert, initializeApp } = await import('firebase-admin/app');
  const { getFirestore, FieldValue, FieldPath } = await import('firebase-admin/firestore');
  const app = initializeApp(
    { credential: cert({ projectId: sa.project_id, clientEmail: sa.client_email, privateKey: sa.private_key }), projectId: sa.project_id },
    'remove-sample-data',
  );
  const db = getFirestore(app);
  const marker = db.doc('config/cleanup');
  const done = (await marker.get()).data() ?? {};

  for (const step of STEPS) {
    if (done[step]) {
      console.log(tag, step, 'already done');
      continue;
    }
    const refs = step === 'sampleShops' ? await sampleShopRefs(db, FieldPath) : await sampleProductRefs(db, FieldPath);
    const snaps = refs.length ? await db.getAll(...refs) : [];
    const backup = {};
    for (const s of snaps) if (s.exists) backup[s.ref.path] = s.data();
    const paths = Object.keys(backup);

    const runId = `${step}-${new Date().toISOString().slice(0, 10)}`;
    await db.doc(`backups/${runId}`).set({ step, count: paths.length, docs: backup, createdAt: FieldValue.serverTimestamp() });

    // Enquiries have a messages subcollection, so delete those recursively.
    for (const path of paths.filter((p) => p.startsWith('enquiries/'))) await db.recursiveDelete(db.doc(path));
    const rest = paths.filter((p) => !p.startsWith('enquiries/'));
    for (let i = 0; i < rest.length; i += 400) {
      const batch = db.batch();
      for (const p of rest.slice(i, i + 400)) batch.delete(db.doc(p));
      await batch.commit();
    }

    const counts = {};
    for (const p of paths) counts[p.split('/')[0]] = (counts[p.split('/')[0]] ?? 0) + 1;
    const batch = db.batch();
    batch.create(db.collection('auditLogs').doc(), {
      actorUid: 'system:remove-sample-data',
      action: step === 'sampleShops' ? 'sample.removeShops' : 'sample.removeProducts',
      targetPath: `backups/${runId}`,
      changes: { deleted: counts, total: paths.length },
      reason: 'Owner approved removing the sample data before launch. Full copy kept in the backup document.',
      createdAt: FieldValue.serverTimestamp(),
    });
    batch.set(marker, { [step]: { total: paths.length, counts, backup: `backups/${runId}`, at: FieldValue.serverTimestamp() } }, { merge: true });
    // Public receipt so the result can be checked without signing in.
    batch.set(db.doc('config/public'), { sampleCleanup: { [step]: { total: paths.length, counts } } }, { merge: true });
    await batch.commit();
    console.log(tag, step, 'removed', paths.length, JSON.stringify(counts));
  }
}

/** Sample repair shops, their services and anything pointing at them. */
async function sampleShopRefs(db, FieldPath) {
  const shops = (await db.collection('providers').where(FieldPath.documentId(), '>=', 'seed-').where(FieldPath.documentId(), '<', 'seed.').get()).docs
    .filter((d) => SEED.test(d.id));
  const ids = shops.map((d) => d.id);
  const refs = shops.map((d) => d.ref);
  const byField = async (collection, field) => {
    for (let i = 0; i < ids.length; i += 30) {
      const snap = await db.collection(collection).where(field, 'in', ids.slice(i, i + 30)).get();
      refs.push(...snap.docs.map((d) => d.ref));
    }
  };
  await byField('services', 'ownerUid');
  await byField('savedShops', 'shopUid');
  await byField('reviews', 'shopUid');
  await byField('customers', 'shopUid');
  await byField('jobs', 'shopUid');
  await byField('enquiries', 'recipientUid');
  await byField('shopLinks', 'ownerUid');
  return dedupe(refs);
}

/** TechMtaani's sample products (listings/seed-*). The store itself and categories stay. */
async function sampleProductRefs(db, FieldPath) {
  const snap = await db.collection('listings').where(FieldPath.documentId(), '>=', 'seed-').where(FieldPath.documentId(), '<', 'seed.').get();
  return snap.docs.filter((d) => SEED.test(d.id)).map((d) => d.ref);
}

function dedupe(refs) {
  const seen = new Map();
  for (const r of refs) seen.set(r.path, r);
  return [...seen.values()];
}

main().catch((err) => {
  console.warn(tag, 'WARNING: sample data was not removed:', err instanceof Error ? err.message : err);
});
