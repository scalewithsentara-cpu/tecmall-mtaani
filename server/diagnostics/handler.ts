import { MAX_IMAGE_BYTES, type DiagnoseErrorCode } from '../../shared/diagnostics.js';
import { get } from '@vercel/blob';
import { adminAuth, adminConfigured, adminDb, usingEmulators } from '../firebaseAdmin.js';
import { fakeModel } from './fakeModel.js';
import { claudeModel } from './claude.js';
import { DEFAULT_FALLBACK_MODELS, DEFAULT_GEMINI_MODEL, geminiModel } from './gemini.js';
import type { DiagnoseModel } from './model.js';
import { DEFAULT_LIMITS, runDiagnosis, type Deps, type Limits } from './service.js';

/**
 * POST /api/diagnose  { sessionId }  with  Authorization: Bearer <Firebase ID token>
 * Works for guests too: they hold an anonymous Firebase account.
 */

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

const error = (status: number, code: DiagnoseErrorCode) => json(status, { ok: false, code });

function intEnv(name: string, fallback: number): number {
  const n = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function limitsFromEnv(): Limits {
  return {
    guestPerDay: intEnv('DIAGNOSE_GUEST_DAILY_LIMIT', DEFAULT_LIMITS.guestPerDay),
    userPerDay: intEnv('DIAGNOSE_USER_DAILY_LIMIT', DEFAULT_LIMITS.userPerDay),
    globalPerDay: intEnv('DIAGNOSE_GLOBAL_DAILY_LIMIT', DEFAULT_LIMITS.globalPerDay),
  };
}

/** Claude when its key is set. Gemini only stands in on a server that has no Claude key yet. */
export function modelFromEnv(): DiagnoseModel | null {
  if (usingEmulators() && process.env.DIAGNOSE_FAKE_AI === 'true') return fakeModel;
  const claudeKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (claudeKey) return claudeModel(claudeKey);
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const fallbacks = process.env.GEMINI_FALLBACK_MODELS?.split(',').map((m) => m.trim()).filter(Boolean);
  return geminiModel(key, process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL, fallbacks ?? DEFAULT_FALLBACK_MODELS);
}

export type Verify = (token: string) => Promise<{ uid: string; anonymous: boolean }>;

export const verifyWithFirebase: Verify = async (token) => {
  const decoded = await adminAuth().verifyIdToken(token);
  return { uid: decoded.uid, anonymous: decoded.firebase?.sign_in_provider === 'anonymous' };
};

/** Device photos live in Vercel Blob (see photos.ts); paths were checked by runDiagnosis. */
const loadFromBlob: Deps['loadImage'] = async (path) => {
  const found = await get(path, { access: 'public', useCache: false });
  if (!found || found.statusCode !== 200) return null;
  if (found.blob.size > MAX_IMAGE_BYTES) return null;
  const data = Buffer.from(await new Response(found.stream).arrayBuffer());
  return { mimeType: found.blob.contentType, data };
};

/** Production wiring. Tests call handleDiagnose with their own deps. */
export function defaultDeps(): { deps: Deps; verify: Verify } | null {
  const model = modelFromEnv();
  if (!model || !adminConfigured()) return null;
  return { deps: { db: adminDb(), model, loadImage: loadFromBlob, limits: limitsFromEnv() }, verify: verifyWithFirebase };
}

export async function handleDiagnose(request: Request, wiring = defaultDeps()): Promise<Response> {
  if (request.method !== 'POST') return error(405, 'bad_request');
  if (!wiring) {
    console.error('Smart Diagnostics is not configured: set ANTHROPIC_API_KEY and the FIREBASE_* server variables.');
    return error(503, 'not_configured');
  }

  const auth = request.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return error(401, 'unauthenticated');

  let caller;
  try {
    caller = await wiring.verify(token);
  } catch {
    return error(401, 'unauthenticated');
  }

  let sessionId: unknown;
  try {
    sessionId = ((await request.json()) as { sessionId?: unknown })?.sessionId;
  } catch {
    return error(400, 'bad_request');
  }
  if (typeof sessionId !== 'string') return error(400, 'bad_request');

  try {
    const outcome = await runDiagnosis(wiring.deps, caller, sessionId);
    return outcome.ok ? json(200, outcome) : error(outcome.httpStatus, outcome.code);
  } catch (err) {
    console.error('diagnose handler error', err instanceof Error ? err.message : err);
    return error(500, 'ai_failed');
  }
}
