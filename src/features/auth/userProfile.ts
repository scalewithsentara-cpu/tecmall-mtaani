import { doc, runTransaction, serverTimestamp, updateDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../../lib/firebase';

function clip(value: string | null | undefined, max: number): string | null {
  if (!value) return null;
  return value.length <= max ? value : null;
}

/**
 * Creates users/{uid} on first sign-in with exactly the keys the rules accept:
 * displayName, photoURL, roles ['user'], status 'active', createdAt, updatedAt.
 * Runs in a transaction so concurrent callers can't double-create. If the doc
 * already exists and has no displayName, fills it in (sign-up sets the name
 * after the account is created).
 */
export async function ensureUserProfile(user: User, displayName?: string) {
  if (!db) return;
  const ref = doc(db, 'users', user.uid);
  const name = clip(displayName ?? user.displayName, 80);

  const fillName = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      tx.set(ref, {
        displayName: name,
        photoURL: clip(user.photoURL, 500),
        roles: ['user'],
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return false;
    }
    return Boolean(name) && !snap.data().displayName && snap.data().status === 'active';
  });

  if (fillName) await updateDoc(ref, { displayName: name, updatedAt: serverTimestamp() });
}
