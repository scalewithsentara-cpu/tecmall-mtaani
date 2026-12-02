import webpush from 'web-push';
import { adminConfigured, adminDb } from '../server/firebaseAdmin.js';
import { cronAllowed, runReminders } from '../server/reminders/reminders.js';

/** Daily repeat-customer reminders, run by Vercel Cron (vercel.json). See server/reminders/reminders.ts. */
export async function GET(request: Request): Promise<Response> {
  if (!cronAllowed(request, process.env.CRON_SECRET)) return Response.json({ ok: false, code: 'forbidden' }, { status: 403 });
  if (!adminConfigured()) return Response.json({ ok: false, code: 'not_configured' }, { status: 503 });
  try {
    const { status, body } = await runReminders({
      db: adminDb(),
      generateKeys: () => webpush.generateVAPIDKeys(),
      send: (sub, payload, keys) =>
        webpush.sendNotification(sub, payload, {
          vapidDetails: { subject: 'https://techmtaani.online', publicKey: keys.publicKey, privateKey: keys.privateKey },
          TTL: 60 * 60 * 24,
          urgency: 'normal',
        }),
    });
    return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
  } catch (err) {
    console.error('reminders failed', err instanceof Error ? err.message : err);
    return Response.json({ ok: false, code: 'failed' }, { status: 500 });
  }
}
