import { adminAuth, adminConfigured, adminDb } from '../server/firebaseAdmin.js';
import { handleAdminUsers } from '../server/admin/users.js';

/**
 * Admin-only list of everyone who has an account (GET), and the email outreach invite
 * list (POST). See server/admin/users.ts.
 */
export async function GET(request: Request): Promise<Response> {
  if (!adminConfigured()) return Response.json({ ok: false, code: 'not_configured' }, { status: 503 });
  try {
    const { status, body } = await handleAdminUsers(request, {
      db: adminDb(),
      verify: (token) => adminAuth().verifyIdToken(token),
      listUsers: (pageToken) => adminAuth().listUsers(1000, pageToken),
    });
    return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
  } catch (err) {
    console.error('admin users failed', err instanceof Error ? err.message : err);
    return Response.json({ ok: false, code: 'failed' }, { status: 500 });
  }
}

export const POST = GET;
