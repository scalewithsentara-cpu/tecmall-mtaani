import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { TECHMALL_SELLER_ID } from '../../shared/catalog.js';
import { autoReply, type ReplyModel } from '../enquiries/autoReply.js';

/**
 * Free phone and browser alerts for enquiries (POST /api/push), using standard Web Push:
 * no SMS or email provider, no account, no key to paste. The server makes its own VAPID
 * key pair on first use and keeps it in the server-only pushKeys collection (Firestore
 * rules deny every client read and write there, as for pushSubscriptions and pushLog).
 *
 * Actions:
 *   key          → { publicKey }                    (no sign-in needed)
 *   subscribe    { subscription } → stores it for the signed-in person (max 5 devices)
 *   unsubscribe  { endpoint }
 *   notify       { enquiryId } → alerts the OTHER side of that enquiry, once per new message.
 *                On a customer's first message it also sends the instant reply.
 */

export type PushSubscriptionJSON = { endpoint: string; keys: { p256dh: string; auth: string } };
export type VapidKeys = { publicKey: string; privateKey: string };
export type Sender = (sub: PushSubscriptionJSON, payload: string, keys: VapidKeys) => Promise<{ statusCode: number }>;
export type PushDeps = {
  db: Firestore;
  verify: (token: string) => Promise<{ uid: string }>;
  generateKeys: () => VapidKeys;
  send: Sender;
  /** AI for instant replies (server/enquiries/autoReply.ts). Without it, the rules-only note goes out. */
  replyModel?: ReplyModel | null;
};
type Result = { status: number; body: Record<string, unknown> };
const fail = (status: number, code: string): Result => ({ status, body: { ok: false, code } });
const MAX_DEVICES = 5;

export async function vapidKeys(deps: Pick<PushDeps, 'db' | 'generateKeys'>): Promise<VapidKeys> {
  const ref = deps.db.doc('pushKeys/vapid');
  return deps.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) return { publicKey: snap.get('publicKey'), privateKey: snap.get('privateKey') };
    const keys = deps.generateKeys();
    tx.set(ref, { ...keys, createdAt: FieldValue.serverTimestamp() });
    return keys;
  });
}

function validSub(v: unknown): v is PushSubscriptionJSON {
  const s = v as PushSubscriptionJSON;
  return Boolean(
    s && typeof s.endpoint === 'string' && s.endpoint.startsWith('https://') && s.endpoint.length < 1000 &&
      s.keys && typeof s.keys.p256dh === 'string' && typeof s.keys.auth === 'string' && s.keys.p256dh.length < 200 && s.keys.auth.length < 100,
  );
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export async function handlePush(request: Request, deps: PushDeps): Promise<Result> {
  if (request.method !== 'POST') return fail(405, 'bad_request');
  let body: { action?: unknown; subscription?: unknown; endpoint?: unknown; enquiryId?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return fail(400, 'bad_request');
  }
  if (body.action === 'key') return { status: 200, body: { ok: true, publicKey: (await vapidKeys(deps)).publicKey } };

  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return fail(401, 'unauthenticated');
  let uid: string;
  try {
    uid = (await deps.verify(token)).uid;
  } catch {
    return fail(401, 'unauthenticated');
  }
  const { db } = deps;
  const subsRef = db.doc(`pushSubscriptions/${uid}`);

  if (body.action === 'subscribe') {
    if (!validSub(body.subscription)) return fail(400, 'bad_request');
    const sub = { endpoint: body.subscription.endpoint, keys: { p256dh: body.subscription.keys.p256dh, auth: body.subscription.keys.auth } };
    await db.runTransaction(async (tx) => {
      const current: PushSubscriptionJSON[] = (await tx.get(subsRef)).get('subs') ?? [];
      const next = [...current.filter((s) => s.endpoint !== sub.endpoint), sub].slice(-MAX_DEVICES);
      tx.set(subsRef, { subs: next, updatedAt: FieldValue.serverTimestamp() });
    });
    return { status: 200, body: { ok: true } };
  }

  if (body.action === 'unsubscribe') {
    if (typeof body.endpoint !== 'string') return fail(400, 'bad_request');
    await db.runTransaction(async (tx) => {
      const current: PushSubscriptionJSON[] = (await tx.get(subsRef)).get('subs') ?? [];
      tx.set(subsRef, { subs: current.filter((s) => s.endpoint !== body.endpoint), updatedAt: FieldValue.serverTimestamp() });
    });
    return { status: 200, body: { ok: true } };
  }

  if (body.action === 'notify') {
    if (typeof body.enquiryId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(body.enquiryId)) return fail(400, 'bad_request');
    const enquiry = await db.doc(`enquiries/${body.enquiryId}`).get();
    if (!enquiry.exists) return fail(404, 'not_found');
    const fromUid: string = enquiry.get('fromUid');
    const recipientUid: string = enquiry.get('recipientUid');
    // TechMtaani's own store has no person behind its uid: its admins answer for it.
    const storeTeam = recipientUid === TECHMALL_SELLER_ID && uid !== fromUid && (await isAdmin(db, uid));
    if (uid !== fromUid && uid !== recipientUid && !storeTeam) return fail(403, 'forbidden');
    const toUid = uid === fromUid ? recipientUid : fromUid;

    // Once per new message: only if the enquiry changed since the last alert to that side.
    const last = enquiry.get('lastMessageAt');
    const logRef = db.doc(`pushLog/${body.enquiryId}`);
    const due = await db.runTransaction(async (tx) => {
      const sent = (await tx.get(logRef)).get(toUid);
      if (sent && last && sent.toMillis() >= last.toMillis()) return false;
      tx.set(logRef, { [toUid]: last ?? FieldValue.serverTimestamp() }, { merge: true });
      return true;
    });
    if (!due) return { status: 200, body: { ok: true, sent: 0 } };

    const isNew = uid === fromUid && enquiry.get('status') === 'open' && !(await enquiry.ref.collection('messages').limit(1).get()).size;
    let title: string;
    let text: string;
    if (uid === fromUid) {
      const name = (enquiry.get('fromName') as string) || 'A customer';
      title = isNew ? `New enquiry from ${name}` : `New message from ${name}`;
      const latest = await enquiry.ref.collection('messages').orderBy('createdAt', 'desc').limit(1).get();
      text = latest.empty ? (enquiry.get('message') as string) : (latest.docs[0].get('body') as string);
    } else {
      // Repair shops have a provider profile, gadget sellers a seller profile (or both).
      const [provider, seller] = await Promise.all([db.doc(`providers/${recipientUid}`).get(), db.doc(`sellers/${recipientUid}`).get()]);
      title = `${(provider.get('displayName') as string) || (seller.get('displayName') as string) || 'The shop'} replied`;
      const latest = await enquiry.ref.collection('messages').orderBy('createdAt', 'desc').limit(1).get();
      text = latest.empty ? '' : (latest.docs[0].get('body') as string);
    }
    const payload = JSON.stringify({ title: clip(title, 80), body: clip(text ?? '', 140), url: `/enquiries/${body.enquiryId}`, tag: body.enquiryId });

    // A message to TechMtaani's store goes to every admin's devices.
    const alert = async () => {
      const people = toUid === TECHMALL_SELLER_ID ? await adminUids(db) : [toUid];
      const keys = await vapidKeys(deps);
      let sent = 0;
      for (const person of people) sent += await sendTo(deps, person, payload, keys);
      return sent;
    };
    // The customer gets an instant reply while the business is alerted.
    const instant = isNew
      ? autoReply(db, enquiry, { model: deps.replyModel }).catch((err) => {
          console.error('auto reply failed', err instanceof Error ? err.message : err);
          return 'skipped' as const;
        })
      : Promise.resolve(undefined);
    const [sent, autoReplied] = await Promise.all([alert(), instant]);
    return { status: 200, body: { ok: true, sent, ...(autoReplied ? { autoReply: autoReplied } : {}) } };
  }
  return fail(400, 'bad_request');
}

async function isAdmin(db: Firestore, uid: string): Promise<boolean> {
  const me = await db.doc(`users/${uid}`).get();
  const roles: unknown = me.get('roles');
  return me.get('status') === 'active' && Array.isArray(roles) && roles.includes('admin');
}

async function adminUids(db: Firestore): Promise<string[]> {
  const snap = await db.collection('users').where('roles', 'array-contains', 'admin').limit(20).get();
  return snap.docs.filter((d) => d.get('status') === 'active').map((d) => d.id);
}

/** Sends to one person's devices and forgets devices that are gone. Returns how many got it. */
export async function sendTo(deps: Pick<PushDeps, 'db' | 'send'>, uid: string, payload: string, keys: VapidKeys): Promise<number> {
  const ref = deps.db.doc(`pushSubscriptions/${uid}`);
  const subs: PushSubscriptionJSON[] = (await ref.get()).get('subs') ?? [];
  if (!subs.length) return 0;
  const gone: string[] = [];
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await deps.send(s, payload, keys);
        sent++;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) gone.push(s.endpoint);
        else console.warn('push failed', code, err instanceof Error ? err.message : err);
      }
    }),
  );
  if (gone.length) await ref.set({ subs: subs.filter((s) => !gone.includes(s.endpoint)) }, { merge: true });
  return sent;
}
