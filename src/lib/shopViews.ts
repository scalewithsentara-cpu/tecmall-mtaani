import { useEffect, useState } from 'react';
import { doc, getDoc, increment, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from '../features/auth/AuthProvider';

/**
 * Counts how often customers look at a shop and tap Call or WhatsApp, for the shop's own
 * numbers and the weekly shop emails (docs/data-model.md 3.18). One count per visitor, shop,
 * kind and day (remembered on this device); the shop's own visits and sample shops don't count.
 * Fire and forget: a failure never gets in the way of the page.
 */
export type ShopCounter = 'views' | 'calls' | 'whatsapp';
const DAY = 86_400_000;
export const today = () => Math.floor(Date.now() / DAY);

export function countShop(shopUid: string | undefined | null, kind: ShopCounter, viewerUid?: string | null): void {
  if (!db || !shopUid || shopUid === viewerUid || shopUid.startsWith('seed-')) return;
  const day = today();
  const seen = `tm_sv_${shopUid}_${kind}_${day}`;
  try {
    if (localStorage.getItem(seen)) return;
    localStorage.setItem(seen, '1');
  } catch {
    // Private mode: count anyway.
  }
  void setDoc(doc(db, 'shopViews', `${shopUid}_${day}`), { shopUid, day, [kind]: increment(1) }, { merge: true }).catch(() => undefined);
}

/** Counts one view of this shop's page once the visitor (if signed in) is known. */
export function useCountShopView(shopUid: string | undefined | null, seed?: boolean): void {
  const { user, loading } = useAuth();
  const viewer = user?.uid ?? null;
  useEffect(() => {
    if (loading || seed || !shopUid) return;
    countShop(shopUid, 'views', viewer);
  }, [shopUid, seed, viewer, loading]);
}

export type ShopNumbers = { views: number; taps: number; lastWeekViews: number };

/** The shop's own numbers for the last 7 days (and the 7 before), read by day so no index is needed. */
export function useShopNumbers(uid: string): ShopNumbers | null {
  const [numbers, setNumbers] = useState<ShopNumbers | null>(null);
  useEffect(() => {
    if (!db) return;
    const t = today();
    const days = Array.from({ length: 14 }, (_, i) => t - i);
    let live = true;
    Promise.all(days.map((d) => getDoc(doc(db!, 'shopViews', `${uid}_${d}`)).catch(() => null)))
      .then((snaps) => {
        if (!live) return;
        const n = { views: 0, taps: 0, lastWeekViews: 0 };
        snaps.forEach((s, i) => {
          const v = s?.data();
          if (!v) return;
          if (i < 7) {
            n.views += Number(v.views) || 0;
            n.taps += (Number(v.calls) || 0) + (Number(v.whatsapp) || 0);
          } else n.lastWeekViews += Number(v.views) || 0;
        });
        setNumbers(n);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [uid]);
  return numbers;
}
