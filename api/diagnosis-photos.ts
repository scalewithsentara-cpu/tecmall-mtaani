import { del, put } from '@vercel/blob';
import { adminAuth, adminConfigured, adminDb } from '../server/firebaseAdmin.js';
import { handleDiagnosisPhotos } from '../server/diagnostics/photos.js';

/**
 * Device photos for a diagnosis. POST multipart { sessionId, file } / DELETE json { sessionId }.
 * Anyone with a Firebase account, guests included (anonymous sign-in). Vercel Blob
 * credentials come from the project's connected store, as for product photos.
 */
async function handle(request: Request): Promise<Response> {
  if (!adminConfigured()) return Response.json({ ok: false, code: 'not_configured' }, { status: 503 });
  try {
    const { status, body } = await handleDiagnosisPhotos(request, {
      db: adminDb(),
      verify: async (token) => {
        const decoded = await adminAuth().verifyIdToken(token);
        return { uid: decoded.uid, anonymous: decoded.firebase?.sign_in_provider === 'anonymous' };
      },
      blob: {
        put: async (path, data, contentType) =>
          (await put(path, data, { access: 'public', contentType, addRandomSuffix: false })).pathname,
        del: (paths) => del(paths),
      },
    });
    return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
  } catch (err) {
    console.error('diagnosis photos failed', err instanceof Error ? err.message : err);
    return Response.json({ ok: false, code: 'upload' }, { status: 500 });
  }
}

export const POST = handle;
export const DELETE = handle;
