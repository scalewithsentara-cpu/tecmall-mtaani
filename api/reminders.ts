import webpush from 'web-push';
import { adminAuth, adminConfigured, adminDb } from '../server/firebaseAdmin.js';
import { cronAllowed, runReminders } from '../server/reminders/reminders.js';
import { runShopEmails, type OwnerInfo } from '../server/email/shopEmails.js';
import { SITE_URL, mailer } from '../server/email/mailer.js';

/**
 * Run by Vercel Cron a few times a day (vercel.json):
 *   - repeat-customer phone alerts (server/reminders/reminders.ts), once per job and kind;
 *   - automatic shop emails: enquiry waiting, weekly report, "here is what you missed"
 *     (server/email/shopEmails.ts). EMAIL_NUDGES=off in Vercel switches the emails off.
 */
const ms = (s?: string | null) => (s ? Date.parse(s) || null : null);

async function owners(uids: string[]): Promise<Map<string, OwnerInfo>> {
  const out = new Map<string, OwnerInfo>();
  for (let i = 0; i < uids.length; i += 100) {
    const { users } = await adminAuth().getUsers(uids.slice(i, i + 100).map((uid) => ({ uid })));
    for (const u of users) {
      // lastRefreshTime moves whenever the app is open (tokens refresh hourly), so it is
      // the best "last active" signal without tracking anything extra.
      const last = Math.max(ms(u.metadata.lastRefreshTime) ?? 0, ms(u.metadata.lastSignInTime) ?? 0);
      out.set(u.uid, {
        email: u.email,
        displayName: u.displayName,
        anonymous: u.providerData.length === 0,
        lastActiveMs: last || null,
        createdMs: ms(u.metadata.creationTime),
      });
    }
  }
  return out;
}

export async function GET(request: Request): Promise<Response> {
  if (!cronAllowed(request, process.env.CRON_SECRET)) return Response.json({ ok: false, code: 'forbidden' }, { status: 403 });
  if (!adminConfigured()) return Response.json({ ok: false, code: 'not_configured' }, { status: 503 });
  const db = adminDb();
  const out: Record<string, unknown> = { ok: true };
  try {
    const { body } = await runReminders({
      db,
      generateKeys: () => webpush.generateVAPIDKeys(),
      send: (sub, payload, keys) =>
        webpush.sendNotification(sub, payload, {
          vapidDetails: { subject: 'https://techmtaani.online', publicKey: keys.publicKey, privateKey: keys.privateKey },
          TTL: 60 * 60 * 24,
          urgency: 'normal',
        }),
    });
    out.reminders = body;
  } catch (err) {
    console.error('reminders failed', err instanceof Error ? err.message : err);
    out.ok = false;
    out.reminders = { ok: false, code: 'failed' };
  }

  const send = mailer();
  if (process.env.EMAIL_NUDGES === 'off' || !send) out.emails = { ok: true, skipped: true };
  else {
    try {
      out.emails = (await runShopEmails({ db, send, owners, siteUrl: SITE_URL })).body;
    } catch (err) {
      console.error('shop emails failed', err instanceof Error ? err.message : err);
      out.ok = false;
      out.emails = { ok: false, code: 'failed' };
    }
  }
  return Response.json(out, { status: out.ok ? 200 : 500, headers: { 'cache-control': 'no-store' } });
}
