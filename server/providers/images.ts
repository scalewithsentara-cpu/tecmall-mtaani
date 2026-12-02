import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import type { BlobStore } from '../listings/images.js';

/**
 * A business's own logo and photos (POST /api/provider-images), stored in Vercel Blob
 * like product photos. Only the owner, holding the provider or seller role on an active
 * account, can change them. The logo is photoURL and the photos photoUrls (first = cover)
 * on providers/{uid} and sellers/{uid}; a business that repairs and sells has both
 * documents, and both get the same values.
 */

export const MAX_SHOP_PHOTOS = 6;
const MAX_BYTES = 4 * 1024 * 1024;
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export type ProviderImageDeps = { db: Firestore; blob: BlobStore; verify: (token: string) => Promise<{ uid: string }> };
type Result = { status: number; body: Record<string, unknown> };
const fail = (status: number, code: string): Result => ({ status, body: { ok: false, code } });

async function owner(deps: ProviderImageDeps, request: Request): Promise<string | Result> {
  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return fail(401, 'unauthenticated');
  let uid: string;
  try {
    uid = (await deps.verify(token)).uid;
  } catch {
    return fail(401, 'unauthenticated');
  }
  const user = await deps.db.doc(`users/${uid}`).get();
  const roles = user.get('roles');
  if (!Array.isArray(roles) || !(roles.includes('provider') || roles.includes('seller')) || user.get('status') !== 'active') return fail(403, 'forbidden');
  return uid;
}

/**
 * True when the file was uploaded here for this shop (providers/{uid}/...). The photo
 * fields can also be written by the owner's own app, so a stored URL alone is not proof
 * that the file is theirs: never delete anything outside the shop's own folder.
 */
export function isOwnShopFile(url: string, uid: string): boolean {
  try {
    const { protocol, pathname } = new URL(url);
    return protocol === 'https:' && pathname.startsWith(`/providers/${uid}/`) && !pathname.includes('..');
  } catch {
    return false;
  }
}

/** POST multipart { kind: 'logo' | 'photo', file }; DELETE json { url }. */
export async function handleProviderImages(request: Request, deps: ProviderImageDeps): Promise<Result> {
  const uid = await owner(deps, request);
  if (typeof uid !== 'string') return uid;
  const snaps = (await Promise.all([deps.db.doc(`providers/${uid}`).get(), deps.db.doc(`sellers/${uid}`).get()])).filter((s) => s.exists);
  if (!snaps.length) return fail(404, 'no_shop');
  const snap = snaps[0];
  const logo: string | null = snap.get('photoURL') ?? null;
  const photos: string[] = snap.get('photoUrls') ?? [];
  const update = async (fields: Record<string, unknown>) => {
    const batch = deps.db.batch();
    for (const s of snaps) batch.update(s.ref, { ...fields, updatedAt: FieldValue.serverTimestamp() });
    await batch.commit();
  };

  if (request.method === 'POST') {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return fail(400, 'bad_request');
    }
    const kind = form.get('kind');
    const file = form.get('file');
    if ((kind !== 'logo' && kind !== 'photo') || !(file instanceof Blob)) return fail(400, 'bad_request');
    const ext = TYPES[file.type];
    if (!ext) return fail(415, 'unsupported_type');
    if (file.size === 0 || file.size > MAX_BYTES) return fail(413, 'too_large');
    if (kind === 'photo' && photos.length >= MAX_SHOP_PHOTOS) return fail(409, 'too_many');

    const url = await deps.blob.put(`providers/${uid}/${kind}-${crypto.randomUUID()}.${ext}`, Buffer.from(await file.arrayBuffer()), file.type);
    if (kind === 'logo') {
      await update({ photoURL: url });
      if (logo && isOwnShopFile(logo, uid)) await deps.blob.del(logo).catch(() => undefined);
    } else {
      await update({ photoUrls: FieldValue.arrayUnion(url) });
    }
    return { status: 200, body: { ok: true, url } };
  }

  if (request.method === 'DELETE') {
    let body: { url?: unknown };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return fail(400, 'bad_request');
    }
    const url = body.url;
    // Only files this shop uses, so the endpoint can't delete anyone else's blobs.
    if (typeof url !== 'string' || (url !== logo && !photos.includes(url))) return fail(404, 'not_found');
    await update(url === logo ? { photoURL: null } : { photoUrls: FieldValue.arrayRemove(url) });
    if (isOwnShopFile(url, uid)) await deps.blob.del(url).catch((err) => console.error('blob delete failed', err instanceof Error ? err.message : err));
    return { status: 200, body: { ok: true } };
  }
  return fail(405, 'bad_request');
}
