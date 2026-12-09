import { timingSafeEqual } from 'node:crypto';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { esc } from './layout.js';

/**
 * "Stop these emails" for the automatic shop emails (server/email/shopEmails.ts).
 * techmtaani.online/email/unsubscribe?u=<uid>&k=<key> (vercel.json sends it to /api/welcome-email).
 *
 *   GET   shows a small page with a "Stop these emails" button. It does not change anything
 *         by itself, because mail scanners open links in emails.
 *   POST  action=off or on, from that page; or the one-click unsubscribe that Gmail and other
 *         mail apps send (body "List-Unsubscribe=One-Click").
 *
 * The key is random per account and stored in the server-only emailPrefs/{uid}, so nobody can
 * switch off someone else's emails without the link from their own inbox.
 */

export type UnsubResult = { status: number; html: string };

function sameKey(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function handleUnsubscribe(request: Request, db: Firestore, siteUrl: string): Promise<UnsubResult> {
  const url = new URL(request.url);
  const uid = url.searchParams.get('u') ?? '';
  const key = url.searchParams.get('k') ?? '';
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid) || !/^[a-f0-9]{32}$/.test(key)) return { status: 400, html: page(siteUrl, 'This link is not complete', 'Open the link from the bottom of the email again, or reply to the email and we will stop them for you.') };

  const ref = db.doc(`emailPrefs/${uid}`);
  const snap = await ref.get();
  const stored = snap.get('key') as string | undefined;
  if (!stored || !sameKey(stored, key)) return { status: 404, html: page(siteUrl, 'This link has expired', 'Reply to any TechMtaani email and we will stop them for you.') };
  const off = snap.get('off') === true;

  if (request.method === 'GET') {
    return off
      ? { status: 200, html: page(siteUrl, 'These emails are off', 'You will not get shop updates from TechMtaani. Customers can still find you and send you enquiries.', form(url, 'on', 'Turn them back on')) }
      : {
          status: 200,
          html: page(
            siteUrl,
            'Stop shop update emails?',
            'These emails tell you when a customer is waiting for your reply, and how many people viewed your shop each week.',
            form(url, 'off', 'Stop these emails'),
          ),
        };
  }
  if (request.method !== 'POST') return { status: 405, html: page(siteUrl, 'Something went wrong', 'Please try again.') };

  const body = await request.text().catch(() => '');
  const params = new URLSearchParams(body);
  const turnOn = params.get('action') === 'on';
  await ref.set({ off: !turnOn, offChangedAt: FieldValue.serverTimestamp() }, { merge: true });
  return turnOn
    ? { status: 200, html: page(siteUrl, 'Emails are back on', 'You will get shop updates from TechMtaani again.') }
    : { status: 200, html: page(siteUrl, 'Done: no more shop update emails', 'You can still see everything in your Business Hub, and turn alerts on there.', form(url, 'on', 'Turn them back on')) };
}

function form(url: URL, action: 'on' | 'off', label: string): string {
  const target = `/email/unsubscribe?u=${encodeURIComponent(url.searchParams.get('u') ?? '')}&k=${encodeURIComponent(url.searchParams.get('k') ?? '')}`;
  return `<form method="post" action="${esc(target)}"><input type="hidden" name="action" value="${action}"><button type="submit">${esc(label)}</button></form>`;
}

function page(siteUrl: string, title: string, text: string, extra = ''): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} · TechMtaani</title>
<style>body{margin:0;background:#f3f5f9;font-family:Arial,Helvetica,sans-serif;color:#10234a}main{max-width:480px;margin:40px auto;background:#fff;border-radius:16px;overflow:hidden}header{background:#10234a;padding:18px 22px;font-size:22px;font-weight:800;color:#fff}header span{color:#ffd43b}section{padding:22px}h1{font-size:21px;margin:0 0 10px}p{line-height:1.55}button{background:#ffd43b;color:#10234a;border:0;border-radius:999px;padding:13px 24px;font-weight:800;font-size:16px;cursor:pointer}a{color:#075bff;font-weight:700}</style></head>
<body><main><header>Tech<span>Mtaani</span></header><section><h1>${esc(title)}</h1><p>${esc(text)}</p>${extra}<p><a href="${esc(siteUrl)}/business">Open my Business Hub</a></p></section></main></body></html>`;
}
