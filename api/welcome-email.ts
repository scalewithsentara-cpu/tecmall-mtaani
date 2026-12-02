import { adminAuth, adminConfigured, adminDb } from '../server/firebaseAdmin.js';
import { handleWelcome, type Email } from '../server/email/welcome.js';

/**
 * POST { kind: 'customer' | 'business' } with the signed-in account's bearer token:
 * sends that account its one-time welcome email. See server/email/welcome.ts.
 *
 * Needs RESEND_API_KEY in Vercel (from resend.com, with techmtaani.online verified there).
 * Optional: EMAIL_FROM (default "TechMtaani <hello@techmtaani.online>"), EMAIL_REPLY_TO.
 * Without the key it does nothing, so sign-up never breaks.
 */
const SITE_URL = process.env.SITE_URL || 'https://techmtaani.online';

async function sendWithResend(email: Email): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || 'TechMtaani <hello@techmtaani.online>',
      to: [email.to],
      subject: email.subject,
      html: email.html,
      text: email.text,
      ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

export async function POST(request: Request): Promise<Response> {
  if (!adminConfigured() || !process.env.RESEND_API_KEY) {
    return Response.json({ ok: false, code: 'not_configured' }, { status: 503 });
  }
  try {
    const { status, body } = await handleWelcome(request, {
      db: adminDb(),
      verify: (token) => adminAuth().verifyIdToken(token),
      account: async (uid) => {
        const u = await adminAuth().getUser(uid);
        return { email: u.email, displayName: u.displayName, anonymous: u.providerData.length === 0 };
      },
      send: sendWithResend,
      siteUrl: SITE_URL,
    });
    return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
  } catch (err) {
    console.error('welcome email failed', err instanceof Error ? err.message : err);
    return Response.json({ ok: false, code: 'failed' }, { status: 500 });
  }
}
