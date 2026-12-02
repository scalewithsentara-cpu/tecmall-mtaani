import { adminAuth, adminConfigured, adminDb } from '../server/firebaseAdmin.js';
import { handleMergeGuest } from '../server/account/mergeGuest.js';

/** POST { guestToken } with the signed-in account's bearer token: keeps a guest's enquiries and diagnoses. */
export async function POST(request: Request): Promise<Response> {
  if (!adminConfigured()) return Response.json({ ok: false, code: 'not_configured' }, { status: 503 });
  try {
    const { status, body } = await handleMergeGuest(request, {
      db: adminDb(),
      verify: (token) => adminAuth().verifyIdToken(token),
      deleteUser: (uid) => adminAuth().deleteUser(uid),
    });
    return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
  } catch (err) {
    console.error('merge guest failed', err instanceof Error ? err.message : err);
    return Response.json({ ok: false, code: 'failed' }, { status: 500 });
  }
}
