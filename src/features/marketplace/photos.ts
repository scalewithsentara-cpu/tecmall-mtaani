import { auth } from '../../lib/firebase';

/** Client side of /api/listing-images (admins, and sellers for their own products). */

const MAX_EDGE = 1600;
const MAX_BYTES = 4 * 1024 * 1024;

/**
 * Shrinks a photo to at most 1600px as WebP, which keeps transparent backgrounds
 * (common on product shots) and stays well under the 4 MB upload limit.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    for (const type of ['image/webp', 'image/jpeg']) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
      if (blob && blob.type === type && blob.size <= MAX_BYTES) return blob;
    }
  } catch {
    // fall through: send the original if the server accepts it
  }
  if (file.size > MAX_BYTES) throw new Error('This photo is too big. Try a smaller one (under 4 MB).');
  return file;
}

const messages: Record<string, string> = {
  unauthenticated: 'Please sign in again.',
  forbidden: 'You can only change photos of your own products.',
  unsupported_type: 'Use a JPG, PNG or WebP photo.',
  too_large: 'This photo is too big. Try a smaller one.',
  too_many: 'This product already has 10 photos. Remove one first.',
  not_found: 'This product or photo no longer exists.',
};

async function call(method: 'POST' | 'DELETE', body: BodyInit, json = false): Promise<{ url?: string }> {
  const user = auth?.currentUser;
  if (!user) throw new Error(messages.unauthenticated);
  const res = await fetch('/api/listing-images', {
    method,
    headers: { authorization: `Bearer ${await user.getIdToken()}`, ...(json ? { 'content-type': 'application/json' } : {}) },
    body,
  }).catch(() => {
    throw new Error('No connection. Check your internet and try again.');
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; code?: string; url?: string };
  if (!res.ok || !data.ok) throw new Error(messages[data.code ?? ''] ?? 'Something went wrong. Please try again.');
  return data;
}

export async function uploadPhoto(listingId: string, file: File): Promise<string> {
  const blob = await preparePhoto(file);
  const form = new FormData();
  form.append('listingId', listingId);
  form.append('file', blob, file.name);
  return (await call('POST', form)).url!;
}

export async function removePhoto(listingId: string, url: string): Promise<void> {
  await call('DELETE', JSON.stringify({ listingId, url }), true);
}
