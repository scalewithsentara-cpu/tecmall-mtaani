import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { MAX_ATTACHMENTS, MAX_UPLOAD_BYTES } from '../../shared/diagnostics.js';

/**
 * Device photos for Smart Diagnostics, stored in Vercel Blob (free) instead of Cloud
 * Storage, which needs Firebase's paid plan.
 *
 * Flow: the client picks a session id, uploads up to 3 photos here, then creates the
 * session with their paths (attachmentPaths). /api/diagnose reads them back and sends
 * them to the AI model. Paths are diagnostics/{uid}/{sessionId}/{random}.{ext}, so the folder
 * check in runDiagnosis still holds, and the random part keeps the file URL unguessable.
 * The URL itself is never sent to the browser.
 */

/** Guess: photos per uid per day (3 per diagnosis times the diagnosis limits, with retries). */
export const PHOTO_DAILY_LIMITS = { guest: 9, user: 30 };

const TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

const SESSION_ID = /^[A-Za-z0-9_-]{1,64}$/;

export type PhotoBlobStore = {
  /** Stores the file and returns its pathname. */
  put(path: string, data: Buffer, contentType: string): Promise<string>;
  del(paths: string[]): Promise<void>;
};

export type PhotoDeps = {
  db: Firestore;
  blob: PhotoBlobStore;
  verify: (token: string) => Promise<{ uid: string; anonymous: boolean }>;
  now?: () => Date;
};

type Result = { status: number; body: Record<string, unknown> };
const fail = (status: number, code: string): Result => ({ status, body: { ok: false, code } });

class Refusal extends Error {
  constructor(readonly result: Result) {
    super(String(result.body.code));
  }
}

/** POST multipart { sessionId, file } adds a photo; DELETE json { sessionId } removes all of a session's photos. */
export async function handleDiagnosisPhotos(request: Request, deps: PhotoDeps): Promise<Result> {
  const auth = request.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return fail(401, 'unauthenticated');
  let caller: { uid: string; anonymous: boolean };
  try {
    caller = await deps.verify(token);
  } catch {
    return fail(401, 'unauthenticated');
  }
  if (request.method === 'POST') return upload(request, deps, caller);
  if (request.method === 'DELETE') return remove(request, deps, caller);
  return fail(405, 'bad_request');
}

async function upload(request: Request, deps: PhotoDeps, caller: { uid: string; anonymous: boolean }): Promise<Result> {
  const { db } = deps;
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, 'bad_request');
  }
  const sessionId = form.get('sessionId');
  const file = form.get('file');
  if (typeof sessionId !== 'string' || !SESSION_ID.test(sessionId) || !(file instanceof Blob)) return fail(400, 'bad_request');
  const ext = TYPES[file.type];
  if (!ext) return fail(415, 'bad_attachments');
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) return fail(413, 'bad_attachments');

  const now = (deps.now ?? (() => new Date()))();
  const day = now.toISOString().slice(0, 10);
  const userRef = db.doc(`users/${caller.uid}`);
  const sessionRef = db.doc(`diagnosticSessions/${sessionId}`);
  const trackerRef = db.doc(`rateLimits/diagphotos_${sessionId}`);
  const dailyRef = db.doc(`rateLimits/diagphotos_${caller.uid}_${day}`);
  const path = `diagnostics/${caller.uid}/${sessionId}/${crypto.randomUUID()}.${ext}`;
  const expiresAt = Timestamp.fromMillis(now.getTime() + 2 * 24 * 60 * 60 * 1000);

  // Reserve a slot first (per session and per day), so parallel uploads can't go over.
  try {
    await db.runTransaction(async (tx) => {
      const [user, session, tracker, daily] = await Promise.all([tx.get(userRef), tx.get(sessionRef), tx.get(trackerRef), tx.get(dailyRef)]);
      if (user.get('status') !== 'active') throw new Refusal(fail(403, 'suspended'));
      // Photos go in before the session is created; after that the session is fixed.
      if (session.exists) throw new Refusal(fail(409, 'bad_attachments'));
      if (tracker.exists && tracker.get('uid') !== caller.uid) throw new Refusal(fail(403, 'bad_attachments'));
      const count = (tracker.get('count') as number | undefined) ?? 0;
      if (count >= MAX_ATTACHMENTS) throw new Refusal(fail(409, 'bad_attachments'));
      const used = (daily.get('count') as number | undefined) ?? 0;
      if (used >= (caller.anonymous ? PHOTO_DAILY_LIMITS.guest : PHOTO_DAILY_LIMITS.user)) throw new Refusal(fail(429, 'rate_limited'));
      tx.set(trackerRef, { kind: 'diagnosePhotos', uid: caller.uid, count: count + 1, paths: FieldValue.arrayUnion(path), expiresAt }, { merge: true });
      tx.set(dailyRef, { kind: 'diagnosePhotos', uid: caller.uid, day, count: used + 1, expiresAt }, { merge: true });
    });
  } catch (err) {
    if (err instanceof Refusal) return err.result;
    throw err;
  }

  try {
    await deps.blob.put(path, Buffer.from(await file.arrayBuffer()), file.type);
  } catch (err) {
    // Give the slot back so the person can try again.
    await trackerRef.update({ count: FieldValue.increment(-1), paths: FieldValue.arrayRemove(path) }).catch(() => undefined);
    await dailyRef.update({ count: FieldValue.increment(-1) }).catch(() => undefined);
    throw err;
  }
  return { status: 200, body: { ok: true, path } };
}

/** Deletes every photo of one of the caller's sessions (used when they clear a diagnosis). */
async function remove(request: Request, deps: PhotoDeps, caller: { uid: string }): Promise<Result> {
  const { db } = deps;
  let sessionId: unknown;
  try {
    sessionId = ((await request.json()) as { sessionId?: unknown })?.sessionId;
  } catch {
    return fail(400, 'bad_request');
  }
  if (typeof sessionId !== 'string' || !SESSION_ID.test(sessionId)) return fail(400, 'bad_request');

  const [session, tracker] = await Promise.all([db.doc(`diagnosticSessions/${sessionId}`).get(), db.doc(`rateLimits/diagphotos_${sessionId}`).get()]);
  if (session.exists && session.get('uid') !== caller.uid) return fail(404, 'not_found');

  // Only the caller's own folder for this session, whatever the documents say.
  const prefix = `diagnostics/${caller.uid}/${sessionId}/`;
  const listed = [...((session.get('attachmentPaths') as unknown[]) ?? []), ...((tracker.get('paths') as unknown[]) ?? [])];
  const paths = [...new Set(listed)].filter((p): p is string => typeof p === 'string' && p.startsWith(prefix) && !p.includes('..'));
  if (paths.length) await deps.blob.del(paths);
  return { status: 200, body: { ok: true, deleted: paths.length } };
}
