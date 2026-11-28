import { useEffect, useState } from 'react';
import { GeoPoint, addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { PRODUCT_CATEGORY_NAMES, type Availability, type Condition, type ProductCategoryId } from '../../../shared/catalog';
import { geohash } from '../../../shared/geo';
import { searchTokens } from '../../../shared/search';
import type { MyBusiness } from '../nearby/myShop';

/**
 * A gadget seller's own products (listings, docs/data-model.md 3.6). Each listing carries
 * a copy of the business location so the Marketplace can show where it is. Photos are
 * added through /api/listing-images, never written here.
 */

export type ProductStatus = 'active' | 'paused';

export type MyProduct = {
  id: string;
  title: string;
  description: string;
  categoryId: ProductCategoryId;
  brand: string;
  model: string;
  condition: Condition;
  price: number | null;
  availability: Availability;
  status: ProductStatus;
  imageUrls: string[];
  moderation?: string;
};

export type ProductInput = Omit<MyProduct, 'id' | 'moderation' | 'imageUrls'>;

function requireDb() {
  if (!db) throw new Error('Firebase is not configured');
  return db;
}

/** The seller's listings, newest first. Sorted on the device (no composite index). */
export function useMyProducts(uid: string | undefined): MyProduct[] | undefined {
  const [state, setState] = useState<MyProduct[] | undefined>(undefined);
  useEffect(() => {
    if (!uid || !db) return setState([]);
    return onSnapshot(
      query(collection(db, 'listings'), where('ownerUid', '==', uid)),
      (snap) =>
        setState(
          snap.docs
            .map((d) => {
              const v = d.data({ serverTimestamps: 'estimate' });
              return {
                id: d.id,
                title: v.title ?? '',
                description: v.description ?? '',
                categoryId: v.categoryId,
                brand: v.brand ?? '',
                model: v.model ?? '',
                condition: v.condition ?? 'new',
                price: v.price?.priceOnRequest ? null : (v.price?.amount ?? null),
                availability: v.availability ?? 'in_stock',
                status: v.status === 'active' ? 'active' : 'paused',
                imageUrls: v.imageUrls ?? [],
                moderation: v.moderation?.status,
                created: v.createdAt?.toMillis?.() ?? Date.now(),
              };
            })
            .sort((a, b) => b.created - a.created)
            .map(({ created: _created, ...p }) => p as MyProduct),
        ),
      (err) => {
        console.error('my products', err);
        setState([]);
      },
    );
  }, [uid]);
  return state;
}

function location(b: MyBusiness) {
  if (b.lat == null || b.lng == null) return null;
  return { geo: new GeoPoint(b.lat, b.lng), geohash: geohash(b.lat, b.lng), area: b.area, city: b.city, country: 'KE', address: b.address };
}

function productFields(p: ProductInput, b: MyBusiness) {
  return {
    title: p.title.trim(),
    description: p.description.trim(),
    categoryId: p.categoryId,
    brand: p.brand.trim(),
    model: p.model.trim(),
    condition: p.condition,
    price: p.price == null ? { currency: 'KES', priceOnRequest: true } : { amount: p.price, currency: 'KES' },
    availability: p.availability,
    status: p.status,
    location: location(b),
    searchTokens: searchTokens(p.title, p.brand, p.model, p.categoryId, PRODUCT_CATEGORY_NAMES[p.categoryId], p.condition, b.displayName, b.area, b.city),
  };
}

export async function addProduct(uid: string, p: ProductInput, b: MyBusiness): Promise<string> {
  const ref = await addDoc(collection(requireDb(), 'listings'), {
    ownerUid: uid,
    ownerType: 'seller',
    businessId: null,
    ...productFields(p, b),
    specs: {},
    moderation: { status: 'ok' },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateProduct(id: string, p: ProductInput, b: MyBusiness) {
  await updateDoc(doc(requireDb(), 'listings', id), { ...productFields(p, b), updatedAt: serverTimestamp() });
}

export async function setProductFields(id: string, fields: Partial<Pick<MyProduct, 'status' | 'availability'>>) {
  await updateDoc(doc(requireDb(), 'listings', id), { ...fields, updatedAt: serverTimestamp() });
}

export async function deleteProduct(id: string) {
  await deleteDoc(doc(requireDb(), 'listings', id));
}
