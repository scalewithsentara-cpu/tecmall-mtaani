import webpush from 'web-push';
import { adminAuth, adminConfigured, adminDb } from '../server/firebaseAdmin.js';
import { handlePush } from '../server/push/push.js';

/** Free phone and browser alerts for enquiries. See server/push/push.ts. */
export async function POST(request: Request): Promise<Response> {
  if (!adminConfigured()) return Response.json({ ok: false, code: 'not_configured' }, { status: 503 });
  try {
    const { status, body } = await handlePush(request, {
      db: adminDb(),
      verify: (token) => adminAuth().verifyIdToken(token),
      generateKeys: () => webpush.generateVAPIDKeys(),
      send: (sub, payload, keys) =>
        webpush.sendNotification(sub, payload, {
          vapidDetails: { subject: 'https://tecmall-mtaani.vercel.app', publicKey: keys.publicKey, privateKey: keys.privateKey },
          TTL: 60 * 60 * 24,
          urgency: 'high',
        }),
    });
    return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
  } catch (err) {
    console.error('push failed', err instanceof Error ? err.message : err);
    return Response.json({ ok: false, code: 'failed' }, { status: 500 });
  }
}
