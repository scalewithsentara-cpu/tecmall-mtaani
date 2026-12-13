import { useEffect, useState } from 'react';
import { collection, getDocs, query, where, type GeoPoint } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import type { ServiceMode } from '../../../shared/catalog';

/** Public provider profiles and their services (docs/data-model.md 3.2 and 3.5). */
export type Provider = {
  id: string;
  displayName: string;
  headline?: string;
  bio?: string;
  serviceCategoryIds: string[];
  serviceModes: ServiceMode[];
  serviceRadiusKm?: number;
  brands?: string[];
  photoURL?: string | null;
  photoUrls?: string[];
  location?: { geo?: GeoPoint; area?: string; city?: string };
  hours?: Record<string, string>;
  contact?: { phone?: string; whatsapp?: string };
  verification?: { status?: string };
  /** Partner associations the shop belongs to, set by admins (shared/partners.ts). */
  partners?: string[];
  seed?: boolean;
};

export type Service = {
  id: string;
  ownerUid: string;
  title: string;
  description?: string;
  categoryId: string;
  priceFrom: number | null;
  currency?: string;
  turnaround?: string;
};

type State = { providers: Provider[]; services: Service[]; loading: boolean; error: boolean };

/**
 * Loads every public provider and service. Guess: fine while the pilot has tens of
 * providers; switch to the geohash range queries in data-model.md 7.1 as it grows.
 */
export function useDirectory(): State {
  const [state, setState] = useState<State>({ providers: [], services: [], loading: Boolean(db), error: false });
  useEffect(() => {
    if (!db) return;
    let live = true;
    Promise.all([
      getDocs(query(collection(db, 'providers'), where('published', '==', true), where('moderation.status', '==', 'ok'))),
      getDocs(query(collection(db, 'services'), where('status', '==', 'active'), where('moderation.status', '==', 'ok'))),
    ])
      .then(([p, s]) => {
        if (!live) return;
        setState({
          providers: p.docs.map((d) => ({ id: d.id, ...d.data() }) as Provider),
          services: s.docs.map((d) => ({ id: d.id, ...d.data() }) as Service),
          loading: false,
          error: false,
        });
      })
      .catch((err) => {
        console.error('directory', err);
        if (live) setState({ providers: [], services: [], loading: false, error: true });
      });
    return () => {
      live = false;
    };
  }, []);
  return state;
}
