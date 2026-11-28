import { del, put } from '@vercel/blob';
import { adminAuth, adminConfigured, adminDb } from '../server/firebaseAdmin.js';
import { handleListingImages } from '../server/listings/images.js';

/**
 * POST (multipart: listingId, file) adds a product photo; DELETE (json: listingId, url)
 * removes one. Admins, or the seller who owns the listing. Vercel Blob credentials come from the project's connected
 * store (BLOB_STORE_ID with Vercel's built-in OIDC token), so there is no secret to set.
 */
async function handle(request: Request): Promise<Response> {
  if (!adminConfigured()) return Response.json({ ok: false, code: 'not_configured' }, { status: 503 });
  try {
    const { status, body } = await handleListingImages(request, {
      db: adminDb(),
      verify: (token) => adminAuth().verifyIdToken(token),
      blob: {
        put: async (path, data, contentType) =>
          (await put(path, data, { access: 'public', contentType, cacheControlMaxAge: 31_536_000 })).url,
        del: (url) => del(url),
      },
    });
    return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
  } catch (err) {
    console.error('listing images failed', err instanceof Error ? err.message : err);
    return Response.json({ ok: false, code: 'failed' }, { status: 500 });
  }
}

export const POST = handle;
export const DELETE = handle;
