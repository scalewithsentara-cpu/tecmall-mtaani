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
  /** Sample data only: an illustrative stock photo, used while there are no uploaded photos. */
  stockImageUrl?: string | null;
  availability: Availability;
  ownerUid: string;
  location?: { area?: string; city?: string } | null;
  seed?: boolean;
};

/** A gadget seller's public profile (sellers/{uid}). */
export type Seller = {
  id: string;
  ownerUid: string;
  displayName: string;
  headline?: string;
  bio?: string;
  photoURL?: string | null;
  photoUrls?: string[];
  offers?: string[];
  productCategoryIds?: string[];
  delivery?: boolean;
  brands?: string[];
  contact?: { phone?: string; whatsapp?: string };
  hours?: Record<string, string>;
  location?: { area?: string; city?: string; address?: string } | null;
  verification?: { status?: string };
  /** Partner associations the shop belongs to, set by admins (shared/partners.ts). */
  partners?: string[];
  seed?: boolean;
};

/** One seller. undefined while loading, null if missing, hidden or removed. */
export function useSeller(id: string | undefined): Seller | null | undefined {
  const [state, setState] = useState<Seller | null | undefined>(undefined);
  useEffect(() => {
    setState(undefined);
    if (!db || !id) return setState(null);
    let live = true;
    getDoc(doc(db, 'sellers', id))
      .then((snap) => live && setState(snap.exists() ? ({ id: snap.id, ...snap.data() } as Seller) : null))
      .catch(() => live && setState(null)); // hidden sellers aren't readable by the public
    return () => {
      live = false;
    };
  }, [id]);
  return state;
}

/** A seller's shown products. Equality filters only, so no composite index is needed. */
export function useSellerListings(ownerUid: string | undefined): Listing[] | undefined {
  const [state, setState] = useState<Listing[] | undefined>(undefined);
  useEffect(() => {
    if (!db || !ownerUid) return setState([]);
    let live = true;
    getDocs(query(collection(db, 'listings'), where('ownerUid', '==', ownerUid), where('status', '==', 'active'), where('moderation.status', '==', 'ok')))
      .then((snap) => live && setState(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Listing).sort((a, b) => a.title.localeCompare(b.title))))
      .catch(() => live && setState([]));
    return () => {
      live = false;
    };
  }, [ownerUid]);
  return state;
}

/** The photos to show: uploaded ones first, else the sample stock photo (flagged so the UI can label it). */
export function listingPhotos(l: Listing): { urls: string[]; stock: boolean } {
  if (l.imageUrls?.length) return { urls: l.imageUrls, stock: false };
  if (l.stockImageUrl) return { urls: [l.stockImageUrl], stock: true };
  return { urls: [], stock: false };
}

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

/**
 * A lighter copy of a sample stock photo for small spots like product cards
 * (Unsplash resizes on its side). Uploaded photos are already capped at 1600px and are used as they are.
 */
export function sizedPhoto(url: string, width: number): string {
  if (!url.startsWith('https://images.unsplash.com/')) return url;
  try {
    const u = new URL(url);
    u.searchParams.set('w', String(width));
    u.searchParams.set('h', String(Math.round((width * 3) / 4)));
    return u.toString();
  } catch {
    return url;
  }
}
