import { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import type { Provider, Service } from './data';

export type ShopDetail = Provider & {
  ownerUid: string;
  published?: boolean;
  offers?: string[];
  delivery?: boolean;
  contact?: { phone?: string; whatsapp?: string };
  location?: Provider['location'] & { address?: string };
};

/** One shop and its shown services. undefined while loading, null if missing or hidden. */
export function useShop(id: string | undefined): { shop: ShopDetail | null | undefined; services: Service[] } {
  const [state, setState] = useState<{ shop: ShopDetail | null | undefined; services: Service[] }>({ shop: undefined, services: [] });
  useEffect(() => {
    if (!id || !db) return setState({ shop: null, services: [] });
    let live = true;
    const firestore = db;
    getDoc(doc(firestore, 'providers', id))
      .then(async (snap) => {
        if (!snap.exists()) return live && setState({ shop: null, services: [] });
        const shop = { id: snap.id, ...snap.data() } as ShopDetail;
        const services = await getDocs(
          query(collection(firestore, 'services'), where('ownerUid', '==', id), where('status', '==', 'active'), where('moderation.status', '==', 'ok')),
        )
          .then((s) => s.docs.map((d) => ({ id: d.id, ...d.data() }) as Service))
          .catch(() => []);
        if (live) setState({ shop, services: services.sort((a, b) => a.title.localeCompare(b.title)) });
      })
      .catch((err) => {
        // Hidden or removed shops are not readable by the public.
        console.warn('shop', err);
        if (live) setState({ shop: null, services: [] });
      });
    return () => {
      live = false;
    };
  }, [id]);
  return state;
}

export type DiagnosisContext = { id: string; device: string; problem: string; summary: string };

/** The diagnosis that led here (?from=), if it belongs to the signed-in person. */
export function useDiagnosisContext(sessionId: string | null, uid: string | undefined): DiagnosisContext | null {
  const [ctx, setCtx] = useState<DiagnosisContext | null>(null);
  useEffect(() => {
    if (!sessionId || !uid || !db) return setCtx(null);
    let live = true;
    getDoc(doc(db, 'diagnosticSessions', sessionId))
      .then((snap) => {
        if (!live || !snap.exists() || snap.get('uid') !== uid) return;
        const d = snap.data();
        const device = [d.device?.brand, d.device?.model].filter(Boolean).join(' ') || d.device?.description || '';
        setCtx({ id: snap.id, device, problem: d.problem ?? '', summary: d.result?.summary ?? '' });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [sessionId, uid]);
  return ctx;
}
