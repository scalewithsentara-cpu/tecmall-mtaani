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
  updateDoc,
  where,
  arrayUnion,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { PRODUCT_CATEGORY_NAMES, SERVICE_CATEGORY_NAMES, type ProductCategoryId, type ServiceMode } from '../../../shared/catalog';
import type { ServiceCategoryId } from '../../../shared/diagnostics';
import { geohash } from '../../../shared/geo';
import { searchTokens } from '../../../shared/search';

/**
 * A business's own side of TechMtaani. A business can repair devices (providers/{uid},
 * shown on Nearby Services), sell gadgets (sellers/{uid}, shown on the Marketplace), or
 * both. Both profiles share the same name, location, contact and hours, so the owner
 * edits one form and we keep the two documents in step (docs/data-model.md 3.2, 3.3, 3.5).
 * Every write uses exactly the shape the Firestore rules accept.
 */

export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type DayKey = (typeof DAY_KEYS)[number];
export const DAY_NAMES: Record<DayKey, string> = {
  mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday',
};

/** What the business does: 'repairs' (Nearby Services) and/or 'sales' (Marketplace). */
export type Offer = 'repairs' | 'sales';

export type ShopProfile = {
  offers: Offer[];
  displayName: string;
  headline: string;
  bio: string;
  serviceCategoryIds: ServiceCategoryId[];
  serviceModes: ServiceMode[];
  serviceRadiusKm: number | null;
  productCategoryIds: ProductCategoryId[];
  delivery: boolean;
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

export type MyProvider = ShopProfile & {
  exists: boolean;
  /** Which of the two profile documents exist. */
  hasProvider: boolean;
  hasSeller: boolean;
  verification?: string;
  /** Why TechMtaani did not approve verification, when it said. */
  verificationNote?: string;
  moderation?: string;
  photoURL: string | null;
  photoUrls: string[];
};
export type MyBusiness = MyProvider;

export const EMPTY_PROFILE: ShopProfile = {
  offers: [],
  displayName: '',
  headline: '',
  bio: '',
  serviceCategoryIds: [],
  serviceModes: ['walk_in'],
  serviceRadiusKm: null,
  productCategoryIds: [],
  delivery: false,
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

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Merges the provider and seller documents into one business. The provider doc leads. */
export function mergeBusiness(provider: Raw | null, seller: Raw | null): MyBusiness | null {
  const d = provider ?? seller;
  if (!d) return null;
  const geo = d.location?.geo as GeoPoint | undefined;
  // Profiles made before businesses could sell have no `offers`: they only repair.
  const offers: Offer[] = (d.offers as Offer[] | undefined) ?? [...(provider ? ['repairs' as const] : []), ...(seller ? ['sales' as const] : [])];
  const mods = [provider?.moderation?.status, seller?.moderation?.status].filter(Boolean) as string[];
  return {
    exists: true,
    hasProvider: Boolean(provider),
    hasSeller: Boolean(seller),
    offers,
    displayName: d.displayName ?? '',
    headline: d.headline ?? '',
    bio: d.bio ?? '',
    serviceCategoryIds: provider?.serviceCategoryIds ?? d.serviceCategoryIds ?? [],
    serviceModes: provider?.serviceModes ?? d.serviceModes ?? ['walk_in'],
    serviceRadiusKm: provider?.serviceRadiusKm ?? null,
    productCategoryIds: seller?.productCategoryIds ?? d.productCategoryIds ?? [],
    delivery: seller?.delivery ?? d.delivery ?? false,
    brands: d.brands ?? [],
    area: d.location?.area ?? '',
    city: d.location?.city ?? '',
    address: d.location?.address ?? '',
    lat: geo ? geo.latitude : null,
    lng: geo ? geo.longitude : null,
    phone: d.contact?.phone ?? '',
    whatsapp: d.contact?.whatsapp ?? '',
    hours: d.hours ?? {},
    published: Boolean(provider?.published || seller?.published),
    photoURL: d.photoURL ?? null,
    photoUrls: d.photoUrls ?? [],
    verification: d.verification?.status,
    verificationNote: d.verification?.note,
    moderation: mods.find((m) => m !== 'ok') ?? mods[0],
  };
}

/**
 * Live view of the signed-in person's business (provider and/or seller profile).
 * undefined while loading, null if they have neither.
 */
export function useMyBusiness(uid: string | undefined): MyBusiness | null | undefined {
  const [docs, setDocs] = useState<{ provider?: Raw | null; seller?: Raw | null }>({});
  useEffect(() => {
    setDocs({});
    if (!uid || !db) return setDocs({ provider: null, seller: null });
    const watch = (col: 'providers' | 'sellers', key: 'provider' | 'seller') =>
      onSnapshot(
        doc(db!, col, uid),
        (snap) => setDocs((prev) => ({ ...prev, [key]: snap.exists() ? snap.data() : null })),
        (err) => {
          console.error(`my ${key}`, err);
          setDocs((prev) => ({ ...prev, [key]: null }));
        },
      );
    const a = watch('providers', 'provider');
    const b = watch('sellers', 'seller');
    return () => {
      a();
      b();
    };
  }, [uid]);
  if (docs.provider === undefined || docs.seller === undefined) return undefined;
  return mergeBusiness(docs.provider, docs.seller);
}

/** Self-service roles (rules allow them for signed-in, non-guest accounts). */
export async function addBusinessRoles(uid: string, offers: Offer[], has: { provider: boolean; seller: boolean }) {
  const add = [...(offers.includes('repairs') && !has.provider ? ['provider'] : []), ...(offers.includes('sales') && !has.seller ? ['seller'] : [])];
  if (!add.length) return;
  await updateDoc(doc(requireDb(), 'users', uid), { roles: arrayUnion(...add), updatedAt: serverTimestamp() });
}

function sharedFields(p: ShopProfile) {
  const hasPin = p.lat != null && p.lng != null;
  return {
    offers: p.offers,
    displayName: p.displayName.trim(),
    headline: p.headline.trim(),
    bio: p.bio.trim(),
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
  };
}

function providerFields(p: ShopProfile) {
  return {
    ...sharedFields(p),
    serviceCategoryIds: p.serviceCategoryIds,
    serviceModes: p.serviceModes,
    serviceRadiusKm: p.serviceModes.includes('home_visit') ? p.serviceRadiusKm : null,
    published: p.published && p.offers.includes('repairs'),
    searchTokens: searchTokens(p.displayName, p.area, p.city, ...p.brands, ...p.serviceCategoryIds.map((c) => SERVICE_CATEGORY_NAMES[c])),
  };
}

function sellerFields(p: ShopProfile) {
  return {
    ...sharedFields(p),
    productCategoryIds: p.productCategoryIds,
    delivery: p.delivery,
    published: p.published && p.offers.includes('sales'),
    searchTokens: searchTokens(p.displayName, p.area, p.city, ...p.brands, ...p.productCategoryIds.map((c) => PRODUCT_CATEGORY_NAMES[c])),
  };
}

/**
 * Saves the business. Creates the provider and/or seller profile it now needs, updates the
 * ones that exist, and hides (never deletes) a profile for something it stopped doing, so
 * services, products and enquiries survive if it starts again.
 */
export async function saveBusiness(uid: string, p: ShopProfile, current: MyBusiness | null, roles: { provider: boolean; seller: boolean }) {
  const firestore = requireDb();
  // Roles first: the rules read them from the committed users doc.
  await addBusinessRoles(uid, p.offers, roles);
  const batch = writeBatch(firestore);
  const media = current ? { photoURL: current.photoURL, photoUrls: current.photoUrls } : {};
  const write = (col: 'providers' | 'sellers', exists: boolean, offered: boolean, fields: Record<string, unknown>) => {
    const ref = doc(firestore, col, uid);
    if (exists) batch.update(ref, { ...fields, updatedAt: serverTimestamp() });
    else if (offered)
      batch.set(ref, {
        ownerUid: uid,
        ...fields,
        ...media,
        businessId: null,
        verification: { status: 'unverified' },
        moderation: { status: 'ok' },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
  };
  write('providers', Boolean(current?.hasProvider), p.offers.includes('repairs'), providerFields(p));
  write('sellers', Boolean(current?.hasSeller), p.offers.includes('sales'), sellerFields(p));
  await batch.commit();
}

/** Shows or hides the whole business. Only what it actually offers goes live. */
export async function setPublished(uid: string, published: boolean, biz: Pick<MyBusiness, 'offers' | 'hasProvider' | 'hasSeller'>) {
  const firestore = requireDb();
  const batch = writeBatch(firestore);
  if (biz.hasProvider) batch.update(doc(firestore, 'providers', uid), { published: published && biz.offers.includes('repairs'), updatedAt: serverTimestamp() });
  if (biz.hasSeller) batch.update(doc(firestore, 'sellers', uid), { published: published && biz.offers.includes('sales'), updatedAt: serverTimestamp() });
  await batch.commit();
}

/** Asks TechMtaani to verify the business (rules allow unverified/rejected -> pending). */
export async function requestVerification(uid: string, biz: Pick<MyBusiness, 'hasProvider' | 'hasSeller'>) {
  const firestore = requireDb();
  const batch = writeBatch(firestore);
  const change = { verification: { status: 'pending', requestedAt: serverTimestamp() }, updatedAt: serverTimestamp() };
  if (biz.hasProvider) batch.update(doc(firestore, 'providers', uid), change);
  if (biz.hasSeller) batch.update(doc(firestore, 'sellers', uid), change);
  await batch.commit();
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
