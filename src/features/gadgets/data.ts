import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../../lib/firebase';
import type { DeviceCategoryId, Locale } from '../../../shared/diagnostics';
import { CHECK_EVERY_MS, addCheck, type GadgetCheck } from '../../../shared/gadgets';
import type { Session } from '../diagnostics/data';

/** My Gadgets (docs/data-model.md 3.20). Rules enforce every write. */

export type Gadget = {
  id: string;
  uid: string;
  categoryId: DeviceCategoryId;
  brand: string | null;
  model: string | null;
  name: string | null;
  checks: GadgetCheck[];
  nextCheckAt: Timestamp;
  remindersOff: boolean;
  locale: Locale;
  createdAt?: Timestamp | null;
};

export type GadgetDetails = Pick<Gadget, 'categoryId' | 'brand' | 'model' | 'name'>;

function requireDb() {
  if (!db) throw new Error('Database not configured');
  return db;
}

const nextAfter = (at: number) => Timestamp.fromMillis(at + CHECK_EVERY_MS);

/** The person's gadgets, check-ups due first. Undefined while loading. */
export function useMyGadgets(uid: string | undefined): Gadget[] | undefined {
  const [found, setFound] = useState<{ uid: string; gadgets: Gadget[] }>();
  useEffect(() => {
    if (!uid || !db) return;
    return onSnapshot(
      query(collection(db, 'gadgets'), where('uid', '==', uid)),
      (snap) => {
        const gadgets = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Gadget);
        gadgets.sort((a, b) => a.nextCheckAt.toMillis() - b.nextCheckAt.toMillis());
        setFound({ uid, gadgets });
      },
      (err) => {
        console.error('Could not load gadgets', err);
        setFound({ uid, gadgets: [] });
      },
    );
  }, [uid]);
  return found && found.uid === uid ? found.gadgets : undefined;
}

export async function saveGadget(user: User, details: GadgetDetails, locale: Locale, first?: GadgetCheck): Promise<string> {
  const ref = doc(collection(requireDb(), 'gadgets'));
  await setDoc(ref, {
    uid: user.uid,
    ...details,
    checks: first ? [first] : [],
    // A gadget with no check yet is due straight away on the page, not by alert.
    nextCheckAt: nextAfter(first?.at ?? Date.now()),
    remindersOff: false,
    locale,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function recordCheck(gadgetId: string, check: GadgetCheck): Promise<void> {
  const ref = doc(requireDb(), 'gadgets', gadgetId);
  await runTransaction(requireDb(), async (tx) => {
    const snap = await tx.get(ref);
    const checks = addCheck((snap.get('checks') as GadgetCheck[] | undefined) ?? [], check);
    tx.update(ref, { checks, nextCheckAt: nextAfter(checks[checks.length - 1].at), updatedAt: serverTimestamp() });
  });
}

export async function setGadgetReminders(gadgetId: string, on: boolean): Promise<void> {
  await updateDoc(doc(requireDb(), 'gadgets', gadgetId), { remindersOff: !on, updatedAt: serverTimestamp() });
}

export async function deleteGadget(gadgetId: string): Promise<void> {
  await deleteDoc(doc(requireDb(), 'gadgets', gadgetId));
}

/** The check a finished health answer counts as; null for other kinds of question. */
export function checkFromSession(s: Session): GadgetCheck | undefined {
  if (s.result?.intent !== 'health') return undefined;
  return { at: s.createdAt?.toMillis() ?? Date.now(), battery: s.battery ?? null, verdict: s.result.verdict ?? null, sessionId: s.id };
}

export function isDue(g: Gadget): boolean {
  return g.checks.length === 0 || g.nextCheckAt.toMillis() <= Date.now();
}
