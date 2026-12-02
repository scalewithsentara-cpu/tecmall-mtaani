import { adminAuth, adminConfigured, adminDb } from '../server/firebaseAdmin.js';
import { writeSeed } from '../server/seed/seed.js';

/**
 * POST /api/seed writes TechMtaani's sample catalog (server/seed/data.ts) into Firestore.
 * It is idempotent: once config/seed holds the current version it writes nothing, so
 * repeated calls cost one read. All sample documents carry seed: true for cleanup.
 * Admins only (Authorization: Bearer <Firebase ID token of an active admin>).
 */
async function isAdmin(request: Request): Promise<boolean> {
  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return false;
  try {
    const { uid } = await adminAuth().verifyIdToken(token);
    const me = (await adminDb().doc(`users/${uid}`).get()).data();
    return Boolean(me && me.status === 'active' && Array.isArray(me.roles) && me.roles.includes('admin'));
  } catch {
    return false;
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!adminConfigured()) return Response.json({ ok: false, code: 'not_configured' }, { status: 503 });
  if (!(await isAdmin(request))) return Response.json({ ok: false, code: 'forbidden' }, { status: 403 });
  try {
    return Response.json({ ok: true, ...(await writeSeed(adminDb())) });
  } catch (err) {
    console.error('seed failed', err instanceof Error ? err.message : err);
    return Response.json({ ok: false, code: 'failed' }, { status: 500 });
  }
}
