import { adminAuth, adminConfigured, adminDb } from '../server/firebaseAdmin.js';
import { handleWelcome } from '../server/email/welcome.js';
import { handleUnsubscribe } from '../server/email/unsubscribe.js';
import { SITE_URL, mailer } from '../server/email/mailer.js';

/**
 * POST { kind: 'customer' | 'business' } with the signed-in account's bearer token:
 * sends that account its one-time welcome email. See server/email/welcome.ts.
 *
 * Also serves techmtaani.online/email/unsubscribe (vercel.json rewrites it here with
 * ?unsubscribe=1), the "Stop these emails" link in shop update emails. See
 * server/email/unsubscribe.ts. It lives in this function to stay within Vercel's function limit.
 *
 * Email sending setup (SMTP_PASSWORD etc.) is in server/email/mailer.ts.
 */
async function unsubscribe(request: Request): Promise<Response> {
  if (!adminConfigured()) return new Response('Not available', { status: 503 });
  try {
    const { status, html } = await handleUnsubscribe(request, adminDb(), SITE_URL);
    return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  } catch (err) {
    console.error('unsubscribe failed', err instanceof Error ? err.message : err);
    return new Response('Something went wrong. Please reply to the email and we will stop them for you.', { status: 500 });
  }
}

export async function GET(request: Request): Promise<Response> {
  if (new URL(request.url).searchParams.get('unsubscribe')) return unsubscribe(request);
  return Response.json({ ok: false, code: 'bad_request' }, { status: 405 });
}

export async function POST(request: Request): Promise<Response> {
  if (new URL(request.url).searchParams.get('unsubscribe')) return unsubscribe(request);
  const send = mailer();
  if (!adminConfigured() || !send) return Response.json({ ok: false, code: 'not_configured' }, { status: 503 });
  try {
    const { status, body } = await handleWelcome(request, {
      db: adminDb(),
      verify: (token) => adminAuth().verifyIdToken(token),
      account: async (uid) => {
        const u = await adminAuth().getUser(uid);
        return { email: u.email, displayName: u.displayName, anonymous: u.providerData.length === 0 };
      },
      send,
      siteUrl: SITE_URL,
    });
    return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
  } catch (err) {
    console.error('welcome email failed', err instanceof Error ? err.message : err);
    return Response.json({ ok: false, code: 'failed' }, { status: 500 });
  }
}
