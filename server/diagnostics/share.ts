import { randomInt } from 'node:crypto';
import { FieldValue, type DocumentData, type Firestore } from 'firebase-admin/firestore';
import { toLocale } from '../../shared/diagnostics.js';
import type { SharedAnswer } from '../../shared/sharedAnswers.js';
import { adminConfigured, adminDb } from '../firebaseAdmin.js';
import { verifyWithFirebase, type Verify } from './handler.js';

/**
 * Sharing an answer with a public link (docs/data-model.md 3.21).
 *   PUT    /api/diagnose { sessionId }  makes the link, or returns the one it already has
 *   DELETE /api/diagnose { sessionId }  stops sharing
 * Only the person who asked can do either. The session itself stays private.
 */

const SESSION_ID = /^[A-Za-z0-9_-]{1,64}$/;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
/** 7 characters: short to send, and over a trillion possibilities, so not worth guessing, without look-alikes such as 0 and O. */
const newShareId = () => Array.from({ length: 7 }, () => LETTERS[randomInt(LETTERS.length)]).join('');

/** What goes public, field by field, so nothing added to a session later leaks out by itself. */
export function publicCopy(session: DocumentData): SharedAnswer {
  const r = session.result;
  return {
    device: {
      categoryId: session.device?.categoryId ?? null,
      brand: session.device?.brand ?? null,
      model: session.device?.model ?? null,
    },
    locale: toLocale(session.locale),
    result: {
      inScope: true,
      intent: r.intent ?? 'problem',
      verdict: r.verdict ?? null,
      findings: r.findings ?? [],
      considerReplacing: r.considerReplacing ?? false,
      summary: r.summary,
      possibleCauses: r.possibleCauses ?? [],
      steps: r.steps ?? [],
      safetyWarning: r.safetyWarning ?? null,
      recommendProfessional: r.recommendProfessional ?? false,
      suggestedServiceCategoryIds: r.suggestedServiceCategoryIds ?? [],
      confidence: r.confidence,
      disclaimer: r.disclaimer,
    },
  };
}

/** The share id, or null when there is no finished answer of this person's to share. */
export async function shareAnswer(db: Firestore, uid: string, sessionId: string): Promise<string | null> {
  const ref = db.collection('diagnosticSessions').doc(sessionId);
  return db.runTransaction(async (tx) => {
    const [snap, user] = await Promise.all([tx.get(ref), tx.get(db.collection('users').doc(uid))]);
    const session = snap.data();
    if (!session || session.uid !== uid || user.get('status') !== 'active') return null;
    if (session.status !== 'completed' || !session.result?.inScope) return null;
    if (session.shareId) return session.shareId as string;
    const shareId = newShareId();
    tx.create(db.collection('sharedAnswers').doc(shareId), { ...publicCopy(session), createdAt: FieldValue.serverTimestamp() });
    tx.update(ref, { shareId });
    return shareId;
  });
}

/** False when the session is not this person's. Fine to call when nothing is shared. */
export async function stopSharing(db: Firestore, uid: string, sessionId: string): Promise<boolean> {
  const ref = db.collection('diagnosticSessions').doc(sessionId);
  return db.runTransaction(async (tx) => {
    const session = (await tx.get(ref)).data();
    if (!session || session.uid !== uid) return false;
    if (session.shareId) {
      tx.delete(db.collection('sharedAnswers').doc(session.shareId));
      tx.update(ref, { shareId: FieldValue.delete() });
    }
    return true;
  });
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export type ShareWiring = { db: Firestore; verify: Verify };
const defaultWiring = (): ShareWiring | null => (adminConfigured() ? { db: adminDb(), verify: verifyWithFirebase } : null);

export async function handleShare(request: Request, wiring = defaultWiring()): Promise<Response> {
  if (!wiring) return json(503, { ok: false, code: 'not_configured' });
  const auth = request.headers.get('authorization') ?? '';
  const caller = auth.startsWith('Bearer ') ? await wiring.verify(auth.slice(7)).catch(() => null) : null;
  if (!caller) return json(401, { ok: false, code: 'unauthenticated' });
  const body = (await request.json().catch(() => null)) as { sessionId?: unknown } | null;
  const sessionId = body?.sessionId;
  if (typeof sessionId !== 'string' || !SESSION_ID.test(sessionId)) return json(400, { ok: false, code: 'bad_request' });

  try {
    if (request.method === 'DELETE') {
      return (await stopSharing(wiring.db, caller.uid, sessionId)) ? json(200, { ok: true }) : json(404, { ok: false, code: 'not_found' });
    }
    const shareId = await shareAnswer(wiring.db, caller.uid, sessionId);
    return shareId ? json(200, { ok: true, shareId }) : json(404, { ok: false, code: 'not_found' });
  } catch (err) {
    console.error('share answer', err instanceof Error ? err.message : err);
    return json(500, { ok: false, code: 'unknown' });
  }
}
