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
import { deleteObject, ref, uploadBytes } from 'firebase/storage';
import type { User } from 'firebase/auth';
import { auth, db, storage } from '../../lib/firebase';
import type {
  DeviceCategoryId,
  DiagnoseErrorCode,
  DiagnosisResult,
  Locale,
  OutcomeStatus,
  SessionStatus,
} from '../../../shared/diagnostics';

/** Client side of diagnosticSessions (docs/data-model.md 3.7). Rules enforce every write. */

export type Session = {
  id: string;
  uid: string;
  device: { categoryId: DeviceCategoryId | null; brand: string | null; model: string | null; description: string | null };
  problem: string;
  attachmentPaths: string[];
  locale: Locale;
  status: SessionStatus;
  result?: DiagnosisResult & { analysedAt?: Timestamp };
  feedback?: { helpful: boolean; rating?: number | null; comment?: string | null };
  outcome?: { status: OutcomeStatus; note?: string | null; providerId?: string | null; enquiryId?: string | null };
  followUpAt?: Timestamp;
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

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif' };

export type NewSession = {
  device: Session['device'];
  problem: string;
  locale: Locale;
  images: Blob[];
};

/**
 * Uploads photos to diagnostics/{uid}/{sessionId}/ first (Storage rules only let the
 * owner write there), then creates the session with exactly the keys the rules allow.
 */
export async function createSession(user: User, input: NewSession): Promise<string> {
  const firestore = requireDb();
  const sessionRef = doc(collection(firestore, 'diagnosticSessions'));
  const attachmentPaths: string[] = [];

  if (input.images.length) {
    if (!storage) throw new DiagnoseError('not_configured');
    try {
      for (const [i, blob] of input.images.entries()) {
        const path = `diagnostics/${user.uid}/${sessionRef.id}/${i + 1}.${EXT[blob.type] ?? 'jpg'}`;
        await uploadBytes(ref(storage, path), blob, { contentType: blob.type || 'image/jpeg' });
        attachmentPaths.push(path);
      }
    } catch (err) {
      console.error('upload failed', err);
      throw new DiagnoseError('upload');
    }
  }

  await setDoc(sessionRef, {
    uid: user.uid,
    device: input.device,
    problem: input.problem,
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
  if (res.ok) return;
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

/** Deletes the photos, then the session (privacy: people can clear their history). */
export async function deleteSession(session: Session) {
  if (storage) {
    const bucket = storage;
    await Promise.all(session.attachmentPaths.map((p) => deleteObject(ref(bucket, p)).catch(() => undefined)));
  }
  await deleteDoc(doc(requireDb(), 'diagnosticSessions', session.id));
}
