import { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import type { Availability, Condition } from '../../../shared/catalog';

/** Public marketplace listings (docs/data-model.md 3.6). Read-only for now. */
export type Listing = {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  brand: string;
  model: string;
  condition: Condition;
  price: { amount?: number; currency?: string; priceOnRequest?: boolean };
  specs: Record<string, string>;
  /** Public photo URLs (Vercel Blob); the first is the cover. */
  imageUrls?: string[];
  availability: Availability;
  ownerUid: string;
  seed?: boolean;
};

type Loaded<T> = { data: T; loading: boolean; error: boolean };

/** All public listings. Fine for the pilot's few hundred items; paginate past that. */
export function useListings(): Loaded<Listing[]> {
  const [state, setState] = useState<Loaded<Listing[]>>({ data: [], loading: Boolean(db), error: false });
  useEffect(() => {
    if (!db) return;
    let live = true;
    getDocs(query(collection(db, 'listings'), where('status', '==', 'active'), where('moderation.status', '==', 'ok')))
      .then((snap) => live && setState({ data: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Listing), loading: false, error: false }))
      .catch((err) => {
        console.error('listings', err);
        if (live) setState({ data: [], loading: false, error: true });
      });
    return () => {
      live = false;
    };
  }, []);
  return state;
}

export function useListing(id: string | undefined): Loaded<Listing | null> {
  const [state, setState] = useState<Loaded<Listing | null>>({ data: null, loading: Boolean(db && id), error: false });
  useEffect(() => {
    if (!db || !id) return;
    let live = true;
    getDoc(doc(db, 'listings', id))
      .then((snap) => live && setState({ data: snap.exists() ? ({ id: snap.id, ...snap.data() } as Listing) : null, loading: false, error: false }))
      .catch(() => live && setState({ data: null, loading: false, error: true }));
    return () => {
      live = false;
    };
  }, [id]);
  return state;
}
