import type { Firestore } from 'firebase-admin/firestore';

/**
 * Moves a guest's enquiries, enquiry messages and diagnoses to the account they just
 * signed in to (POST /api/merge-guest). Needed when a guest signs in to an account that
 * already exists: Firebase can only keep the guest's uid when the account is brand new
 * (the client links it), so here the server re-points the guest's documents instead.
 * Both ID tokens are verified, and the old one must belong to an anonymous guest.
 */

type Token = { uid: string; firebase?: { sign_in_provider?: string } };
export type MergeDeps = {
  db: Firestore;
  verify: (token: string) => Promise<Token>;
  deleteUser: (uid: string) => Promise<void>;
};
type Result = { status: number; body: Record<string, unknown> };
const fail = (status: number, code: string): Result => ({ status, body: { ok: false, code } });

export async function handleMergeGuest(request: Request, deps: MergeDeps): Promise<Result> {
  if (request.method !== 'POST') return fail(405, 'bad_request');
  const auth = request.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  let body: { guestToken?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return fail(400, 'bad_request');
  }
  if (!token || typeof body.guestToken !== 'string') return fail(401, 'unauthenticated');

  let me: Token;
  let guest: Token;
  try {
    [me, guest] = await Promise.all([deps.verify(token), deps.verify(body.guestToken)]);
  } catch {
    return fail(401, 'unauthenticated');
  }
  if (guest.firebase?.sign_in_provider !== 'anonymous') return fail(403, 'not_a_guest');
  if (me.firebase?.sign_in_provider === 'anonymous') return fail(403, 'still_a_guest');
  if (me.uid === guest.uid) return { status: 200, body: { ok: true, moved: 0 } };

  const { db } = deps;
  const writes: Array<[FirebaseFirestore.DocumentReference, Record<string, unknown>]> = [];
  const enquiries = await db.collection('enquiries').where('fromUid', '==', guest.uid).get();
  for (const e of enquiries.docs) {
    writes.push([e.ref, { fromUid: me.uid }]);
    const msgs = await e.ref.collection('messages').where('senderUid', '==', guest.uid).get();
    for (const m of msgs.docs) writes.push([m.ref, { senderUid: me.uid }]);
  }
  const sessions = await db.collection('diagnosticSessions').where('uid', '==', guest.uid).get();
  for (const s of sessions.docs) writes.push([s.ref, { uid: me.uid }]);

  for (let i = 0; i < writes.length; i += 400) {
    const batch = db.batch();
    for (const [ref, data] of writes.slice(i, i + 400)) batch.update(ref, data);
    await batch.commit();
  }
  // The guest account is now empty; remove it so it can't be used again.
  await db.doc(`users/${guest.uid}`).delete().catch(() => undefined);
  await deps.deleteUser(guest.uid).catch((err) => console.warn('could not delete guest', err instanceof Error ? err.message : err));
  return { status: 200, body: { ok: true, moved: enquiries.size + sessions.size } };
}
