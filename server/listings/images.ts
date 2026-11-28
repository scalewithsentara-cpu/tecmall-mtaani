import { FieldValue, type Firestore } from 'firebase-admin/firestore';

/**
 * Product photos for marketplace listings, stored in Vercel Blob (public, cpt1) rather
 * than Cloud Storage, which needs Firebase's paid plan. Admins can change any listing's
 * photos (audited). A seller, on an active account, can change photos of listings they own.
 */

export const MAX_LISTING_IMAGES = 10;
export const MAX_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024; // Vercel functions accept bodies up to 4.5 MB.
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export type BlobStore = {
  put(path: string, data: Buffer, contentType: string): Promise<string>;
  del(url: string): Promise<void>;
};

export type ImageDeps = { db: Firestore; blob: BlobStore; verify: (token: string) => Promise<{ uid: string }> };

type Result = { status: number; body: Record<string, unknown> };
const fail = (status: number, code: string): Result => ({ status, body: { ok: false, code } });

const LISTING_ID = /^[A-Za-z0-9_-]{1,128}$/;

type Actor = { uid: string; admin: boolean; seller: boolean };

async function actor(deps: ImageDeps, request: Request): Promise<Actor | Result> {
  const auth = request.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return fail(401, 'unauthenticated');
  let uid: string;
  try {
    uid = (await deps.verify(token)).uid;
  } catch {
    return fail(401, 'unauthenticated');
  }
  const user = await deps.db.doc(`users/${uid}`).get();
  const roles = user.get('roles');
  if (!Array.isArray(roles) || user.get('status') !== 'active') return fail(403, 'forbidden');
  const admin = roles.includes('admin');
  const seller = roles.includes('seller');
  if (!admin && !seller) return fail(403, 'forbidden');
  return { uid, admin, seller };
}

/** Admins may change any listing; a seller only their own (ownerUid). */
function mayChange(who: Actor, listing: FirebaseFirestore.DocumentSnapshot): boolean {
  return who.admin || (who.seller && listing.get('ownerUid') === who.uid);
}

/** Writes the change; admin changes to someone's listing also get an audit entry. */
async function apply(db: Firestore, who: Actor, listing: FirebaseFirestore.DocumentSnapshot, action: string, changes: Record<string, unknown>, update: Record<string, unknown>) {
  if (!who.admin || listing.get('ownerUid') === who.uid) {
    await listing.ref.update({ ...update, updatedAt: FieldValue.serverTimestamp() });
    return;
  }
  await audited(db, who.uid, action, listing.ref.path, changes, (batch, logId) =>
    batch.update(listing.ref, { ...update, lastAuditLogId: logId, updatedAt: FieldValue.serverTimestamp() }),
  );
}

/** POST multipart form { listingId, file } adds a photo; DELETE json { listingId, url } removes one. */
export async function handleListingImages(request: Request, deps: ImageDeps): Promise<Result> {
  const who = await actor(deps, request);
  if (!('uid' in who)) return who;

  if (request.method === 'POST') {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return fail(400, 'bad_request');
    }
    const listingId = form.get('listingId');
    const file = form.get('file');
    if (typeof listingId !== 'string' || !LISTING_ID.test(listingId) || !(file instanceof Blob)) return fail(400, 'bad_request');
    const ext = TYPES[file.type];
    if (!ext) return fail(415, 'unsupported_type');
    if (file.size === 0 || file.size > MAX_IMAGE_UPLOAD_BYTES) return fail(413, 'too_large');

    const ref = deps.db.doc(`listings/${listingId}`);
    const snap = await ref.get();
    if (!snap.exists) return fail(404, 'not_found');
    if (!mayChange(who, snap)) return fail(403, 'forbidden');
    const current: string[] = snap.get('imageUrls') ?? [];
    if (current.length >= MAX_LISTING_IMAGES) return fail(409, 'too_many');

    const url = await deps.blob.put(`listings/${listingId}/${crypto.randomUUID()}.${ext}`, Buffer.from(await file.arrayBuffer()), file.type);
    await apply(deps.db, who, snap, 'listing.image.add', { imageUrls: { added: url } }, { imageUrls: FieldValue.arrayUnion(url) });
    return { status: 200, body: { ok: true, url } };
  }

  if (request.method === 'DELETE') {
    let body: { listingId?: unknown; url?: unknown };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return fail(400, 'bad_request');
    }
    const { listingId, url } = body;
    if (typeof listingId !== 'string' || !LISTING_ID.test(listingId) || typeof url !== 'string') return fail(400, 'bad_request');
    const ref = deps.db.doc(`listings/${listingId}`);
    const snap = await ref.get();
    if (!snap.exists) return fail(404, 'not_found');
    if (!mayChange(who, snap)) return fail(403, 'forbidden');
    // Only delete files this listing actually uses, so the endpoint can't remove arbitrary blobs.
    if (!((snap.get('imageUrls') ?? []) as string[]).includes(url)) return fail(404, 'not_found');
    await apply(deps.db, who, snap, 'listing.image.remove', { imageUrls: { removed: url } }, { imageUrls: FieldValue.arrayRemove(url) });
    await deps.blob.del(url).catch((err) => console.error('blob delete failed', err instanceof Error ? err.message : err));
    return { status: 200, body: { ok: true } };
  }

  return fail(405, 'bad_request');
}

/** Admin SDK writes bypass rules, so write the audit entry ourselves (data-model.md section 6). */
async function audited(
  db: Firestore,
  actorUid: string,
  action: string,
  targetPath: string,
  changes: Record<string, unknown>,
  write: (batch: FirebaseFirestore.WriteBatch, logId: string) => void,
): Promise<void> {
  const log = db.collection('auditLogs').doc();
  const batch = db.batch();
  batch.set(log, { actorUid, action, targetPath, changes, reason: null, createdAt: FieldValue.serverTimestamp() });
  write(batch, log.id);
  await batch.commit();
}
