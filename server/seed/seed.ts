import { FieldValue, GeoPoint, type Firestore } from 'firebase-admin/firestore';
import { PRODUCT_CATEGORIES, SERVICE_CATEGORY_NAMES, TECHMALL_SELLER_ID } from '../../shared/catalog.js';
import { SERVICE_CATEGORIES } from '../../shared/diagnostics.js';
import { geohash } from '../../shared/geo.js';
import { searchTokens } from '../../shared/search.js';
import { SEED_LISTINGS, SEED_PROVIDERS } from './data.js';
import { STOCK_PHOTOS, stockPhotoUrl } from './photos.js';

/**
 * Bump when the sample data changes, so the next seed call rewrites it.
 * config/seed records the version last written; a call with the same version writes nothing.
 */
export const SEED_VERSION = 3; // 2: renamed TechMall to TechMtaani. 3: stock photos.

const NAIROBI_CBD = { lat: -1.2841, lng: 36.8233 };

/** Firestore documents for the sample catalog, keyed by path. Every one has seed: true. */
export function seedDocuments(): Map<string, Record<string, unknown>> {
  const docs = new Map<string, Record<string, unknown>>();
  const stamp = { seed: true, updatedAt: FieldValue.serverTimestamp() };
  const location = (lat: number, lng: number, area: string, city: string) => ({
    geo: new GeoPoint(lat, lng),
    geohash: geohash(lat, lng),
    area,
    city,
    country: 'KE',
  });

  PRODUCT_CATEGORIES.forEach((c, i) =>
    docs.set(`categories/${c.id}`, { kind: 'product', name: c.name, slug: c.id, parentId: null, order: i, active: true, ...stamp }),
  );
  SERVICE_CATEGORIES.forEach((id, i) =>
    docs.set(`categories/${id}`, { kind: 'service', name: SERVICE_CATEGORY_NAMES[id], slug: id, parentId: null, order: i, active: true, ...stamp }),
  );

  docs.set(`sellers/${TECHMALL_SELLER_ID}`, {
    ownerUid: TECHMALL_SELLER_ID,
    displayName: 'TechMtaani',
    bio: "TechMtaani's own store: new and refurbished gadgets, checked by our technicians.",
    location: location(NAIROBI_CBD.lat, NAIROBI_CBD.lng, 'CBD', 'Nairobi'),
    contact: {},
    businessId: null,
    published: true,
    verification: { status: 'verified' },
    moderation: { status: 'ok' },
    ...stamp,
  });

  for (const l of SEED_LISTINGS) {
    docs.set(`listings/seed-${l.id}`, {
      ownerUid: TECHMALL_SELLER_ID,
      ownerType: 'seller',
      businessId: null,
      title: l.title,
      description: l.description,
      categoryId: l.categoryId,
      brand: l.brand,
      model: l.model,
      condition: l.condition,
      price: { amount: l.price, currency: 'KES' },
      specs: l.specs,
      imagePaths: [],
      // Illustrative stock photo, shown only while the listing has no uploaded photos.
      stockImageUrl: STOCK_PHOTOS[l.id] ? stockPhotoUrl(STOCK_PHOTOS[l.id]) : null,
      availability: l.availability,
      location: location(NAIROBI_CBD.lat, NAIROBI_CBD.lng, 'CBD', 'Nairobi'),
      status: 'active',
      moderation: { status: 'ok' },
      searchTokens: searchTokens(l.title, l.brand, l.model, l.categoryId, l.condition),
      ...stamp,
    });
  }

  for (const pr of SEED_PROVIDERS) {
    const id = `seed-${pr.id}`;
    docs.set(`providers/${id}`, {
      ownerUid: id,
      displayName: pr.displayName,
      headline: pr.headline,
      bio: pr.bio,
      serviceCategoryIds: pr.serviceCategoryIds,
      serviceModes: pr.serviceModes,
      serviceRadiusKm: pr.serviceRadiusKm,
      location: location(pr.lat, pr.lng, pr.area, pr.city),
      contact: {},
      hours: pr.hours,
      businessId: null,
      published: true,
      verification: { status: 'unverified' },
      moderation: { status: 'ok' },
      searchTokens: searchTokens(pr.displayName, pr.area, pr.city, ...pr.serviceCategoryIds.map((c) => SERVICE_CATEGORY_NAMES[c])),
      ...stamp,
    });
    for (const sv of pr.services) {
      docs.set(`services/seed-${sv.id}`, {
        ownerUid: id,
        ownerType: 'provider',
        businessId: null,
        title: sv.title,
        description: sv.description,
        categoryId: sv.categoryId,
        priceFrom: sv.priceFrom,
        currency: 'KES',
        priceNote: 'Final price depends on the device and parts.',
        turnaround: sv.turnaround,
        status: 'active',
        moderation: { status: 'ok' },
        searchTokens: searchTokens(sv.title, pr.displayName, pr.city),
        ...stamp,
      });
    }
  }
  return docs;
}

/** Writes the sample catalog once per SEED_VERSION. Returns how many documents it wrote. */
export async function writeSeed(db: Firestore): Promise<{ written: number; version: number }> {
  const marker = db.doc('config/seed');
  const current = (await marker.get()).get('version');
  if (current === SEED_VERSION) return { written: 0, version: SEED_VERSION };

  const docs = [...seedDocuments()];
  for (let i = 0; i < docs.length; i += 400) {
    const batch = db.batch();
    // merge keeps fields added since seeding, such as product photos (imageUrls).
    for (const [path, data] of docs.slice(i, i + 400)) batch.set(db.doc(path), data, { merge: true });
    await batch.commit();
  }
  await marker.set({ version: SEED_VERSION, documents: docs.length, seededAt: FieldValue.serverTimestamp() });
  return { written: docs.length, version: SEED_VERSION };
}
