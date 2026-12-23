import { FieldValue, Timestamp, type DocumentData, type Firestore } from 'firebase-admin/firestore';
import {
  MAX_ATTACHMENTS,
  MAX_IMAGE_BYTES,
  toIntent,
  toLocale,
  type DiagnoseErrorCode,
} from '../../shared/diagnostics.js';
import { CHECK_EVERY_MS, addCheck, type GadgetCheck } from '../../shared/gadgets.js';
import type { DiagnoseModel, ModelImage } from './model.js';
import { normalizeResult, parseModelJson } from './normalize.js';
import { systemInstruction, userText, type SessionInput } from './prompt.js';

/**
 * Runs one Smart Diagnostics analysis (data-model.md section 3.7):
 *   submitted | failed  →  analysing  →  completed | failed
 *
 * The client creates the session (rules check its shape and owner). This server
 * code, using the Admin SDK, is the only writer of status, result and followUpAt.
 */

export type Limits = {
  /** Analyses per uid per day for anonymous (guest) accounts. */
  guestPerDay: number;
  /** Analyses per uid per day for signed-up accounts. */
  userPerDay: number;
  /** Cost brake: analyses per day across everyone. */
  globalPerDay: number;
};

/** Guess: limits for the pilot. Override with DIAGNOSE_*_DAILY_LIMIT env vars. */
export const DEFAULT_LIMITS: Limits = { guestPerDay: 3, userPerDay: 10, globalPerDay: 1000 };

/** Guess: ask "did this solve it?" 24 hours after a diagnosis (data-model.md section 5). */
export const FOLLOW_UP_MS = 24 * 60 * 60 * 1000;

/** An analysis that has been "analysing" this long is treated as crashed and can be retried. */
export const STALE_ANALYSING_MS = 3 * 60 * 1000;

export type Caller = { uid: string; anonymous: boolean };

export type ImageLoader = (path: string) => Promise<ModelImage | null>;

export type Deps = {
  db: Firestore;
  model: DiagnoseModel;
  loadImage: ImageLoader;
  limits?: Limits;
  now?: () => Date;
};

export type Outcome =
  | { ok: true; status: 'completed' }
  | { ok: false; code: DiagnoseErrorCode; httpStatus: number };

class Refusal extends Error {
  constructor(
    readonly code: DiagnoseErrorCode,
    readonly httpStatus: number,
  ) {
    super(code);
  }
}

const SESSION_ID = /^[A-Za-z0-9_-]{1,64}$/;

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10); // UTC day; Kenya is UTC+3, close enough for a quota.
}

export async function runDiagnosis(deps: Deps, caller: Caller, sessionId: string): Promise<Outcome> {
  const { db, model } = deps;
  const limits = deps.limits ?? DEFAULT_LIMITS;
  const now = deps.now ?? (() => new Date());

  if (!SESSION_ID.test(sessionId)) return { ok: false, code: 'bad_request', httpStatus: 400 };

  const ref = db.collection('diagnosticSessions').doc(sessionId);
  const today = dayKey(now());
  const quotaRef = db.collection('rateLimits').doc(`diagnose_${caller.uid}_${today}`);
  const globalRef = db.collection('rateLimits').doc(`diagnose_all_${today}`);
  let session: DocumentData;

  // 1. Claim the session and spend quota in one transaction, so a double tap or two
  //    tabs cannot run (and pay for) the same analysis twice.
  try {
    session = await db.runTransaction(async (tx) => {
      const userRef = db.collection('users').doc(caller.uid);
      const [snap, userSnap, quotaSnap, globalSnap] = await Promise.all([
        tx.get(ref),
        tx.get(userRef),
        tx.get(quotaRef),
        tx.get(globalRef),
      ]);

      // Someone else's session looks the same as a missing one.
      if (!snap.exists || snap.get('uid') !== caller.uid) throw new Refusal('not_found', 404);
      if (userSnap.get('status') !== 'active') throw new Refusal('suspended', 403);

      const data = snap.data()!;
      if (data.status === 'completed') return data;
      if (data.status === 'analysing') {
        const since = (data.updatedAt as Timestamp | undefined)?.toMillis() ?? 0;
        if (now().getTime() - since < STALE_ANALYSING_MS) throw new Refusal('in_progress', 409);
      }

      const used = (quotaSnap.get('count') as number | undefined) ?? 0;
      if (used >= (caller.anonymous ? limits.guestPerDay : limits.userPerDay)) throw new Refusal('rate_limited', 429);
      const usedGlobal = (globalSnap.get('count') as number | undefined) ?? 0;
      if (usedGlobal >= limits.globalPerDay) throw new Refusal('busy', 503);

      const expires = Timestamp.fromMillis(now().getTime() + 2 * 24 * 60 * 60 * 1000);
      tx.set(quotaRef, { count: used + 1, kind: 'diagnose', uid: caller.uid, day: today, expiresAt: expires }, { merge: true });
      tx.set(globalRef, { count: usedGlobal + 1, kind: 'diagnose', day: today, expiresAt: expires }, { merge: true });
      tx.update(ref, { status: 'analysing', updatedAt: FieldValue.serverTimestamp() });
      return data;
    });
  } catch (err) {
    if (err instanceof Refusal) return { ok: false, code: err.code, httpStatus: err.httpStatus };
    throw err;
  }

  if (session.status === 'completed') return { ok: true, status: 'completed' };

  const fail = async (code: DiagnoseErrorCode, httpStatus: number): Promise<Outcome> => {
    await ref.update({ status: 'failed', updatedAt: FieldValue.serverTimestamp() });
    return { ok: false, code, httpStatus };
  };

  // 2. Attachments. Rules cannot loop over a list, so the folder check happens here
  //    (data-model.md 3.7, "Server must check").
  const paths: unknown[] = Array.isArray(session.attachmentPaths) ? session.attachmentPaths : [];
  const prefix = `diagnostics/${caller.uid}/${sessionId}/`;
  if (
    paths.length > MAX_ATTACHMENTS ||
    !paths.every((p) => typeof p === 'string' && p.startsWith(prefix) && !p.includes('..') && p.length > prefix.length)
  ) {
    return fail('bad_attachments', 400);
  }

  const images: ModelImage[] = [];
  for (const path of paths as string[]) {
    const img = await deps.loadImage(path);
    if (!img || img.data.length > MAX_IMAGE_BYTES || !img.mimeType.startsWith('image/')) return fail('bad_attachments', 400);
    images.push(img);
  }

  // 3. Ask the model, then check and clean what it said before storing it.
  const locale = toLocale(session.locale);
  try {
    const reply = await model.generate({
      system: systemInstruction(locale),
      text: userText(session as SessionInput),
      images,
    });
    const { text, model: answeredBy } = typeof reply === 'object' ? reply : { text: reply, model: model.id };
    const result = normalizeResult(parseModelJson(text), { model: answeredBy, locale, intent: toIntent(session.intent) });
    await ref.update({
      status: 'completed',
      result: { ...result, analysedAt: FieldValue.serverTimestamp() },
      // Only a problem can be "solved", so only problems get the follow-up question.
      ...(result.intent === 'problem' && { followUpAt: Timestamp.fromMillis(now().getTime() + FOLLOW_UP_MS) }),
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (session.gadgetId && result.inScope && result.intent === 'health') {
      const check: GadgetCheck = { at: now().getTime(), battery: session.battery ?? null, verdict: result.verdict ?? null, sessionId };
      // The answer is already saved, so a problem here must not turn it into a failure.
      await addCheckToGadget(db, caller.uid, session.gadgetId, check).catch((err) => console.error('check not added', err));
    }
    return { ok: true, status: 'completed' };
  } catch (err) {
    console.error('diagnosis failed', { sessionId, error: err instanceof Error ? err.message : String(err) });
    // The person got nothing, so give the try back (for example, the AI was overloaded).
    const refund = { count: FieldValue.increment(-1) };
    await Promise.all([quotaRef.update(refund), globalRef.update(refund)]).catch(() => undefined);
    return fail('ai_failed', 502);
  }
}

/** Puts a finished health check in the history of the saved gadget it was about (My Gadgets). */
async function addCheckToGadget(db: Firestore, uid: string, gadgetId: string, check: GadgetCheck): Promise<void> {
  const ref = db.collection('gadgets').doc(gadgetId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.get('uid') !== uid) return;
    tx.update(ref, {
      checks: addCheck((snap.get('checks') as GadgetCheck[] | undefined) ?? [], check),
      nextCheckAt: Timestamp.fromMillis(check.at + CHECK_EVERY_MS),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
}
