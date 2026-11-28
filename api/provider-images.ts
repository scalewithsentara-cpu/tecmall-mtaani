import { del, put } from '@vercel/blob';
import { adminAuth, adminConfigured, adminDb } from '../server/firebaseAdmin.js';
import { handleProviderImages } from '../server/providers/images.js';

/** A shop's logo and photos. POST multipart { kind, file } / DELETE json { url }. Shop owners only. */
async function handle(request: Request): Promise<Response> {
  if (!adminConfigured()) return Response.json({ ok: false, code: 'not_configured' }, { status: 503 });
  try {
    const { status, body } = await handleProviderImages(request, {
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
    console.error('provider images failed', err instanceof Error ? err.message : err);
    return Response.json({ ok: false, code: 'failed' }, { status: 500 });
  }
}

export const POST = handle;
export const DELETE = handle;
