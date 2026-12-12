/**
 * One-time step, run when Vercel builds `main` (after the rules sync): marks enquiries the
 * shop had already answered in the app with shopRepliedAt (the time of the shop's first
 * message), so their customers can still leave a review under the new rule that reviews
 * through an enquiry need a shop reply. config/cleanup.shopReplies records that it ran.
 * Like the other build steps, it never fails the build.
 */

const tag = '[backfill-shop-replies]';

async function main() {
  if (process.env.VERCEL_ENV !== 'production') return console.log(tag, 'skipped: not a Vercel production build');
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return console.log(tag, 'skipped: FIREBASE_SERVICE_ACCOUNT is not set for the build');

  const sa = JSON.parse(raw);
  const { cert, initializeApp } = await import('firebase-admin/app');
  const { getFirestore, FieldValue } = await import('firebase-admin/firestore');
  const app = initializeApp(
    { credential: cert({ projectId: sa.project_id, clientEmail: sa.client_email, privateKey: sa.private_key }), projectId: sa.project_id },
    'backfill-shop-replies',
  );
  const db = getFirestore(app);
  const marker = db.doc('config/cleanup');
  if ((await marker.get()).get('shopReplies')) return console.log(tag, 'already done');

  let checked = 0;
  let marked = 0;
  for (const e of (await db.collection('enquiries').get()).docs) {
    checked++;
    if (e.get('shopRepliedAt')) continue;
    const fromUid = e.get('fromUid');
    const msgs = await e.ref.collection('messages').orderBy('createdAt', 'asc').get();
    const reply = msgs.docs.find((m) => m.get('senderUid') !== fromUid && !m.get('auto'));
    if (!reply) continue;
    await e.ref.update({ shopRepliedAt: reply.get('createdAt') ?? FieldValue.serverTimestamp() });
    marked++;
  }
  await marker.set({ shopReplies: { checked, marked, at: FieldValue.serverTimestamp() } }, { merge: true });
  console.log(tag, 'checked', checked, 'enquiries, marked', marked);
}

main().catch((err) => console.error(tag, 'failed (build continues):', err instanceof Error ? err.message : err));
