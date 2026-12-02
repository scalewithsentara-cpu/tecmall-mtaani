/**
 * Publishes firestore.rules to the live Firebase project when Vercel builds `main`,
 * so a rules change goes live with the code that needs it (no console step).
 *
 * Runs only on Vercel production builds that have FIREBASE_SERVICE_ACCOUNT. It never
 * fails the build: on any error it prints a warning and the old rules stay live.
 * Afterwards config/public.firestoreRules.sha256 records what is live, so anyone can
 * check it (config/public is world-readable).
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const tag = '[sync-firebase-rules]';

async function main() {
  if (process.env.VERCEL_ENV !== 'production') return console.log(tag, 'skipped: not a Vercel production build');
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return console.log(tag, 'skipped: FIREBASE_SERVICE_ACCOUNT is not set for the build');

  const sa = JSON.parse(raw);
  const { cert, initializeApp } = await import('firebase-admin/app');
  const { getSecurityRules } = await import('firebase-admin/security-rules');
  const { getFirestore, FieldValue } = await import('firebase-admin/firestore');
  const app = initializeApp({
    credential: cert({ projectId: sa.project_id, clientEmail: sa.client_email, privateKey: sa.private_key }),
    projectId: sa.project_id,
  });

  const source = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  const sha256 = createHash('sha256').update(source).digest('hex');
  const rules = getSecurityRules(app);
  const live = await rules.getFirestoreRuleset().catch(() => null);
  const liveSource = live?.source?.map((f) => f.content).join('\n');

  if (liveSource === source) {
    console.log(tag, 'Firestore rules already up to date', sha256.slice(0, 12));
  } else {
    const ruleset = await rules.releaseFirestoreRulesetFromSource(source);
    console.log(tag, 'released Firestore rules', ruleset.name, sha256.slice(0, 12));
  }
  await getFirestore(app).doc('config/public').set(
    { firestoreRules: { sha256, syncedAt: FieldValue.serverTimestamp() } },
    { merge: true },
  );
}

main().catch((err) => {
  console.warn(tag, 'WARNING: could not publish Firestore rules:', err instanceof Error ? err.message : err);
});
