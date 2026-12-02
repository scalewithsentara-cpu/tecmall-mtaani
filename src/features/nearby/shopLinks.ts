import { useCallback, useEffect, useState } from 'react';
import { collection, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { isValidSlug, slugCandidates } from '../../../shared/shopLinks';

/**
 * Client side of readable shop links (shared/shopLinks.ts). A shop may own several names
 * over time; the newest is the one we show and share, and the older ones keep working.
 */

type LinkDoc = { slug: string; createdAt: number };

/** The newest link name the shop owns. undefined while loading, null if it has none. */
export function useMyShopLink(uid: string | undefined): string | null | undefined {
  const [state, setState] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    setState(undefined);
    if (!uid || !db) return setState(null);
    return onSnapshot(
      query(collection(db, 'shopLinks'), where('ownerUid', '==', uid)),
      (snap) => {
        const links: LinkDoc[] = snap.docs.map((d) => ({
          slug: d.id,
          // A link just written locally has no server time yet: it is the newest.
          createdAt: d.get('createdAt', { serverTimestamps: 'estimate' })?.toMillis?.() ?? Date.now(),
        }));
        links.sort((a, b) => b.createdAt - a.createdAt);
        setState(links[0]?.slug ?? null);
      },
      (err) => {
        console.error('my shop link', err);
        setState(null);
      },
    );
  }, [uid]);
  return state;
}

export type ClaimResult = 'ok' | 'taken' | 'invalid';

/** Takes a link name for the signed-in shop. Names are first come, first served. */
export async function claimShopLink(uid: string, slug: string): Promise<ClaimResult> {
  if (!db) throw new Error('Firebase is not configured');
  if (!isValidSlug(slug)) return 'invalid';
  const ref = doc(db, 'shopLinks', slug);
  const snap = await getDoc(ref);
  if (snap.exists()) return snap.get('ownerUid') === uid ? 'ok' : 'taken';
  try {
    // The rules refuse to overwrite an existing name, so a race is lost, not stolen.
    await setDoc(ref, { ownerUid: uid, createdAt: serverTimestamp() });
    return 'ok';
  } catch (err) {
    const again = await getDoc(ref).catch(() => null);
    if (again?.exists() && again.get('ownerUid') !== uid) return 'taken';
    throw err;
  }
}

/** Gives a shop with no link one made from its name, trying a few variants. */
export async function ensureShopLink(uid: string, name: string, area: string): Promise<string | null> {
  for (const slug of slugCandidates(name, area)) {
    if ((await claimShopLink(uid, slug)) === 'ok') return slug;
  }
  return null;
}

/** Who owns a link name. undefined while loading, null if nobody does. */
export function useShopLinkOwner(slug: string | undefined): string | null | undefined {
  const [state, setState] = useState<{ slug?: string; owner: string | null } | undefined>(undefined);
  const load = useCallback(() => {
    if (!slug || !db || !isValidSlug(slug)) return Promise.resolve(null);
    return getDoc(doc(db, 'shopLinks', slug))
      .then((s) => (s.exists() ? (s.get('ownerUid') as string) : null))
      .catch((err) => {
        console.warn('shop link', err);
        return null;
      });
  }, [slug]);
  useEffect(() => {
    let live = true;
    load().then((owner) => live && setState({ slug, owner }));
    return () => {
      live = false;
    };
  }, [load, slug]);
  return state && state.slug === slug ? state.owner : undefined;
}
