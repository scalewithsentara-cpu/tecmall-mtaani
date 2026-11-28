import { useEffect, useState } from 'react';
import {
  GeoPoint,
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  arrayUnion,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { SERVICE_CATEGORY_NAMES, type ServiceMode } from '../../../shared/catalog';
import type { ServiceCategoryId } from '../../../shared/diagnostics';
import { geohash } from '../../../shared/geo';
import { searchTokens } from '../../../shared/search';

/**
 * A repair shop's own side of Nearby Services: its providers/{uid} profile and its
 * services (docs/data-model.md 3.2, 3.5). Every write uses exactly the shape the
 * Firestore rules accept.
 */

export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type DayKey = (typeof DAY_KEYS)[number];
export const DAY_NAMES: Record<DayKey, string> = {
  mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday',
};

export type ShopProfile = {
  displayName: string;
  headline: string;
  bio: string;
  serviceCategoryIds: ServiceCategoryId[];
  serviceModes: ServiceMode[];
  serviceRadiusKm: number | null;
  brands: string[];
  area: string;
  city: string;
  address: string;
  lat: number | null;
  lng: number | null;
  phone: string;
  whatsapp: string;
  hours: Partial<Record<DayKey, string>>;
  published: boolean;
};

export type MyProvider = ShopProfile & { exists: boolean; verification?: string; moderation?: string; photoURL: string | null; photoUrls: string[] };

export const EMPTY_PROFILE: ShopProfile = {
  displayName: '',
  headline: '',
  bio: '',
  serviceCategoryIds: [],
  serviceModes: ['walk_in'],
  serviceRadiusKm: null,
  brands: [],
  area: '',
  city: 'Nairobi',
  address: '',
  lat: null,
  lng: null,
  phone: '',
  whatsapp: '',
  hours: { mon: '08:00-18:00', tue: '08:00-18:00', wed: '08:00-18:00', thu: '08:00-18:00', fri: '08:00-18:00', sat: '09:00-15:00' },
  published: true,
};

function requireDb() {
  if (!db) throw new Error('Firebase is not configured');
  return db;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromDoc(d: any): MyProvider {
  const geo = d.location?.geo as GeoPoint | undefined;
  return {
    exists: true,
    displayName: d.displayName ?? '',
    headline: d.headline ?? '',
    bio: d.bio ?? '',
    serviceCategoryIds: d.serviceCategoryIds ?? [],
    serviceModes: d.serviceModes ?? [],
    serviceRadiusKm: d.serviceRadiusKm ?? null,
    brands: d.brands ?? [],
    area: d.location?.area ?? '',
    city: d.location?.city ?? '',
    address: d.location?.address ?? '',
    lat: geo ? geo.latitude : null,
    lng: geo ? geo.longitude : null,
    phone: d.contact?.phone ?? '',
    whatsapp: d.contact?.whatsapp ?? '',
    hours: d.hours ?? {},
    published: d.published ?? false,
    photoURL: d.photoURL ?? null,
    photoUrls: d.photoUrls ?? [],
    verification: d.verification?.status,
    moderation: d.moderation?.status,
  };
}

/** Live view of the signed-in person's provider profile. undefined while loading, null if none. */
export function useMyProvider(uid: string | undefined): MyProvider | null | undefined {
  const [state, setState] = useState<MyProvider | null | undefined>(undefined);
  useEffect(() => {
    if (!uid || !db) return setState(null);
    return onSnapshot(
      doc(db, 'providers', uid),
      (snap) => setState(snap.exists() ? fromDoc(snap.data()) : null),
      (err) => {
        console.error('my provider', err);
        setState(null);
      },
    );
  }, [uid]);
  return state;
}

/** Self-service role (rules allow it for signed-in, non-guest accounts). */
export async function becomeProvider(uid: string) {
  await updateDoc(doc(requireDb(), 'users', uid), { roles: arrayUnion('provider'), updatedAt: serverTimestamp() });
}

function profileFields(p: ShopProfile) {
  const hasPin = p.lat != null && p.lng != null;
  return {
    displayName: p.displayName.trim(),
    headline: p.headline.trim(),
    bio: p.bio.trim(),
    serviceCategoryIds: p.serviceCategoryIds,
    serviceModes: p.serviceModes,
    serviceRadiusKm: p.serviceModes.includes('home_visit') ? p.serviceRadiusKm : null,
    brands: p.brands,
    location: hasPin
      ? {
          geo: new GeoPoint(p.lat!, p.lng!),
          geohash: geohash(p.lat!, p.lng!),
          area: p.area.trim(),
          city: p.city.trim(),
          country: 'KE',
          address: p.address.trim(),
        }
      : null,
    contact: { phone: p.phone, whatsapp: p.whatsapp },
    hours: p.hours,
    published: p.published,
    searchTokens: searchTokens(
      p.displayName,
      p.area,
      p.city,
      ...p.brands,
      ...p.serviceCategoryIds.map((c) => SERVICE_CATEGORY_NAMES[c]),
    ),
  };
}

export async function saveProfile(uid: string, p: ShopProfile, isNew: boolean) {
  const ref = doc(requireDb(), 'providers', uid);
  if (isNew) {
    await setDoc(ref, {
      ownerUid: uid,
      ...profileFields(p),
      businessId: null,
      verification: { status: 'unverified' },
      moderation: { status: 'ok' },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    await updateDoc(ref, { ...profileFields(p), updatedAt: serverTimestamp() });
  }
}

export async function setPublished(uid: string, published: boolean) {
  await updateDoc(doc(requireDb(), 'providers', uid), { published, updatedAt: serverTimestamp() });
}

// ------------------------------------------------------------------ services

export type ServiceStatus = 'draft' | 'active' | 'paused';

export type MyService = {
  id: string;
  title: string;
  description: string;
  categoryId: ServiceCategoryId;
  priceFrom: number | null;
  priceNote: string;
  turnaround: string;
  status: ServiceStatus;
  moderation?: string;
};

export type ServiceInput = Omit<MyService, 'id' | 'moderation'>;

export function useMyServices(uid: string | undefined): MyService[] | undefined {
  const [state, setState] = useState<MyService[] | undefined>(undefined);
  useEffect(() => {
    if (!uid || !db) return setState([]);
    return onSnapshot(
      query(collection(db, 'services'), where('ownerUid', '==', uid)),
      (snap) =>
        setState(
          snap.docs
            .map((d) => {
              const v = d.data();
              return {
                id: d.id,
                title: v.title ?? '',
                description: v.description ?? '',
                categoryId: v.categoryId,
                priceFrom: v.priceFrom ?? null,
                priceNote: v.priceNote ?? '',
                turnaround: v.turnaround ?? '',
                status: v.status,
                moderation: v.moderation?.status,
              } as MyService;
            })
            .sort((a, b) => a.title.localeCompare(b.title)),
        ),
      (err) => {
        console.error('my services', err);
        setState([]);
      },
    );
  }, [uid]);
  return state;
}

function serviceFields(s: ServiceInput, shopName: string, city: string) {
  return {
    title: s.title.trim(),
    description: s.description.trim(),
    categoryId: s.categoryId,
    priceFrom: s.priceFrom,
    currency: 'KES',
    priceNote: s.priceNote.trim(),
    turnaround: s.turnaround.trim(),
    status: s.status,
    searchTokens: searchTokens(s.title, shopName, city),
  };
}

export async function addService(uid: string, s: ServiceInput, shopName: string, city: string) {
  await addDoc(collection(requireDb(), 'services'), {
    ownerUid: uid,
    ownerType: 'provider',
    businessId: null,
    ...serviceFields(s, shopName, city),
    moderation: { status: 'ok' },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateService(id: string, s: ServiceInput, shopName: string, city: string) {
  await updateDoc(doc(requireDb(), 'services', id), { ...serviceFields(s, shopName, city), updatedAt: serverTimestamp() });
}

export async function setServiceStatus(id: string, status: ServiceStatus) {
  await updateDoc(doc(requireDb(), 'services', id), { status, updatedAt: serverTimestamp() });
}

export async function deleteService(id: string) {
  await deleteDoc(doc(requireDb(), 'services', id));
}
