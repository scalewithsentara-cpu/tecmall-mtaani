import { countRef } from '../../lib/refStats';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db } from '../../lib/firebase';
import type {
  DeviceCategoryId,
  DiagnoseErrorCode,
  DiagnosisResult,
  Intent,
  Locale,
  OutcomeStatus,
  SessionStatus,
} from '../../../shared/diagnostics';

/** Client side of diagnosticSessions (docs/data-model.md 3.7). Rules enforce every write. */

export type Session = {
  id: string;
  uid: string;
  device: { categoryId: DeviceCategoryId | null; brand: string | null; model: string | null; description: string | null };
  /** The kind of question the person picked, if any. The answer's own kind is result.intent. */
  intent?: Intent;
  /** The saved gadget this is about, and the battery health typed in (My Gadgets). */
  gadgetId?: string;
  battery?: number;
  problem: string;
  attachmentPaths: string[];
  locale: Locale;
  status: SessionStatus;
  result?: DiagnosisResult & { analysedAt?: Timestamp };
  feedback?: { helpful: boolean; rating?: number | null; comment?: string | null };
  outcome?: { status: OutcomeStatus; note?: string | null; providerId?: string | null; enquiryId?: string | null };
  followUpAt?: Timestamp;
  /** Set while the answer has a public link (shared/sharedAnswers.ts). */
  shareId?: string;
  createdAt?: Timestamp;
};

export class DiagnoseError extends Error {
  constructor(readonly code: DiagnoseErrorCode | 'upload' | 'offline' | 'unknown') {
    super(code);
  }
}

function requireDb() {
  if (!db) throw new DiagnoseError('not_configured');
  return db;
}

export type NewSession = {
  device: Session['device'];
  intent: Intent | null;
  gadgetId: string | null;
  battery: number | null;
  problem: string;
  locale: Locale;
  images: Blob[];
};

/** Sends one photo to /api/diagnosis-photos (Vercel Blob) and returns its stored path. */
async function uploadPhoto(user: User, sessionId: string, blob: Blob, i: number): Promise<string> {
  const form = new FormData();
  form.append('sessionId', sessionId);
  form.append('file', blob, `photo-${i + 1}`);
  let res: Response;
  try {
    res = await fetch('/api/diagnosis-photos', {
      method: 'POST',
      headers: { authorization: `Bearer ${await user.getIdToken()}` },
      body: form,
    });
  } catch {
    throw new DiagnoseError('offline');
  }
  const body = (await res.json().catch(() => null)) as { ok?: boolean; path?: string; code?: string } | null;
  if (res.ok && body?.ok && body.path) return body.path;
  const code = body?.code;
  if (code === 'rate_limited' || code === 'bad_attachments' || code === 'suspended') throw new DiagnoseError(code);
  throw new DiagnoseError('upload');
}

/**
 * Uploads the photos first (the server files them under diagnostics/{uid}/{sessionId}/),
 * then creates the session with exactly the keys the rules allow.
 */
export async function createSession(user: User, input: NewSession): Promise<string> {
  const firestore = requireDb();
  const sessionRef = doc(collection(firestore, 'diagnosticSessions'));
  const attachmentPaths = await Promise.all(input.images.map((blob, i) => uploadPhoto(user, sessionRef.id, blob, i)));

  await setDoc(sessionRef, {
    uid: user.uid,
    device: input.device,
    problem: input.problem,
    ...(input.intent && { intent: input.intent }),
    ...(input.gadgetId && { gadgetId: input.gadgetId }),
    ...(input.battery && { battery: input.battery }),
    attachmentPaths,
    locale: input.locale,
    status: 'submitted',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return sessionRef.id;
}

/** Asks the server to run the analysis. The result arrives through the session snapshot. */
export async function requestDiagnosis(sessionId: string): Promise<void> {
  const user = auth?.currentUser;
  if (!user) throw new DiagnoseError('unauthenticated');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new DiagnoseError('offline');
  const token = await user.getIdToken();
  let res: Response;
  try {
    res = await fetch('/api/diagnose', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ sessionId }),
    });
  } catch {
    throw new DiagnoseError('offline');
  }
  if (res.ok) {
    countRef('checks');
    return;
  }
  const body = (await res.json().catch(() => null)) as { code?: DiagnoseErrorCode } | null;
  throw new DiagnoseError(body?.code ?? 'unknown');
}

export function watchSession(id: string, onChange: (s: Session | null) => void, onError: (e: Error) => void) {
  return onSnapshot(
    doc(requireDb(), 'diagnosticSessions', id),
    (snap) => onChange(snap.exists() ? ({ id: snap.id, ...snap.data() } as Session) : null),
    onError,
  );
}

export function watchMySessions(uid: string, onChange: (s: Session[]) => void) {
  const q = query(collection(requireDb(), 'diagnosticSessions'), where('uid', '==', uid), orderBy('createdAt', 'desc'), limit(10));
  return onSnapshot(
    q,
    (snap) => onChange(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Session)),
    (err) => console.error('Could not load diagnosis history', err),
  );
}

export async function saveFeedback(id: string, helpful: boolean) {
  await updateDoc(doc(requireDb(), 'diagnosticSessions', id), {
    feedback: { helpful, submittedAt: serverTimestamp() },
    updatedAt: serverTimestamp(),
  });
}

/** Successful Assistance Outcome, reported by the person (data-model.md section 5). */
export async function saveOutcome(session: Session, status: Exclude<OutcomeStatus, 'pending'>) {
  // Keep the shop and enquiry this diagnosis led to (set when an enquiry is sent).
  const links: { providerId?: string; enquiryId?: string } = {};
  if (session.outcome?.providerId) links.providerId = session.outcome.providerId;
  if (session.outcome?.enquiryId) links.enquiryId = session.outcome.enquiryId;
  await updateDoc(doc(requireDb(), 'diagnosticSessions', session.id), {
    outcome: { status, ...links, reportedAt: serverTimestamp() },
    updatedAt: serverTimestamp(),
  });
}

async function changeSharing(method: 'PUT' | 'DELETE', sessionId: string): Promise<void> {
  const user = auth?.currentUser;
  if (!user) throw new DiagnoseError('unauthenticated');
  const res = await fetch('/api/diagnose', {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${await user.getIdToken()}` },
    body: JSON.stringify({ sessionId }),
  });
  if (!res.ok) throw new DiagnoseError('unknown');
}

/** Makes a public link to the answer. It arrives as shareId through the session snapshot. */
export const startSharing = (sessionId: string) => changeSharing('PUT', sessionId);
export const stopSharing = (sessionId: string) => changeSharing('DELETE', sessionId);

/** Deletes the photos, then the session (privacy: people can clear their history). */
export async function deleteSession(session: Session) {
  // First, and allowed to fail: once the session is gone nobody could take the link down.
  if (session.shareId) await stopSharing(session.id);
  const user = auth?.currentUser;
  if (user && session.attachmentPaths.length) {
    await fetch('/api/diagnosis-photos', {
      method: 'DELETE',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify({ sessionId: session.id }),
    }).catch((err) => console.error('Could not delete diagnosis photos', err));
  }
  await deleteDoc(doc(requireDb(), 'diagnosticSessions', session.id));
}
