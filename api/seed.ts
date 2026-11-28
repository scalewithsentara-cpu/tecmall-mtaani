import { adminConfigured, adminDb } from '../server/firebaseAdmin.js';
import { writeSeed } from '../server/seed/seed.js';

/**
 * POST /api/seed writes TechMtaani's sample catalog (server/seed/data.ts) into Firestore.
 * It is idempotent: once config/seed holds the current version it writes nothing, so
 * repeated calls cost one read. All sample documents carry seed: true for cleanup.
 */
export async function POST(): Promise<Response> {
  if (!adminConfigured()) return Response.json({ ok: false, code: 'not_configured' }, { status: 503 });
  try {
    return Response.json({ ok: true, ...(await writeSeed(adminDb())) });
  } catch (err) {
    console.error('seed failed', err instanceof Error ? err.message : err);
    return Response.json({ ok: false, code: 'failed' }, { status: 500 });
  }
}
