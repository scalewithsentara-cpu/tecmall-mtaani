import { useEffect, useState } from 'react';
import { collection, getDocs, query, where, type DocumentData, type QueryDocumentSnapshot } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { MIN_NEW_SHOPS, newestLinks, pickNewShops, type NewShop, type ShopProfile } from '../../../shared/newShops';

export type NewShopCard = NewShop & { href: string };

function millis(value: unknown): number {
  return (value as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
}

function toProfile(kind: ShopProfile['kind'], d: QueryDocumentSnapshot<DocumentData>): ShopProfile {
  const x = d.data();
  return {
    id: d.id,
    kind,
    displayName: x.displayName,
    headline: x.headline,
    offers: x.offers,
    photoURL: x.photoURL,
    photoUrls: x.photoUrls,
    verified: x.verification?.status === 'verified',
    seed: x.seed === true,
    createdAt: millis(x.createdAt),
  };
}

/**
 * The newest verified shops for the homepage strip. null while loading, and an empty
 * list when there are too few to show (or anything fails): the strip then stays hidden.
 */
export function useNewShops(): NewShopCard[] | null {
  const [shops, setShops] = useState<NewShopCard[] | null>(db ? null : []);
  useEffect(() => {
    if (!db) return;
    const store = db;
    let live = true;
    const publicOnly = (name: string) =>
      query(collection(store, name), where('published', '==', true), where('moderation.status', '==', 'ok'));
    (async () => {
      const [providers, sellers] = await Promise.all([getDocs(publicOnly('providers')), getDocs(publicOnly('sellers'))]);
      const picked = pickNewShops([
        ...providers.docs.map((d) => toProfile('provider', d)),
        ...sellers.docs.map((d) => toProfile('seller', d)),
      ]);
      if (picked.length < MIN_NEW_SHOPS) return [];
      // Readable links (techmtaani.online/<name>); a shop without one uses its page link.
      const links = await getDocs(query(collection(store, 'shopLinks'), where('ownerUid', 'in', picked.map((s) => s.id))))
        .then((snap) => newestLinks(snap.docs.map((d) => ({ slug: d.id, ownerUid: d.get('ownerUid'), createdAt: millis(d.get('createdAt')) }))))
        .catch(() => new Map<string, string>());
      return picked.map((s) => ({
        ...s,
        href: links.has(s.id) ? `/${links.get(s.id)}` : s.repairPage ? `/nearby/shop/${s.id}` : `/marketplace/seller/${s.id}`,
      }));
    })()
      .then((list) => live && setShops(list))
      .catch((err) => {
        console.warn('new shops', err);
        if (live) setShops([]);
      });
    return () => {
      live = false;
    };
  }, []);
  return shops;
}
