import { describe, expect, test } from 'vitest';
import { distanceKm, geohash } from '../../shared/geo.js';
import { searchTokens } from '../../shared/search.js';
import { SERVICE_CATEGORIES } from '../../shared/diagnostics.js';
import { PRODUCT_CATEGORIES } from '../../shared/catalog.js';
import { SEED_LISTINGS, SEED_PROVIDERS } from '../../server/seed/data.js';
import { seedDocuments } from '../../server/seed/seed.js';
import { STOCK_PHOTOS } from '../../server/seed/photos.js';

describe('geo helpers', () => {
  test('geohash matches the reference encoding', () => {
    expect(geohash(57.64911, 10.40744, 11)).toBe('u4pruydqqvj');
  });
  test('distance Nairobi CBD to Mombasa is about 440 km', () => {
    const d = distanceKm({ lat: -1.2841, lng: 36.8233 }, { lat: -4.0612, lng: 39.6682 });
    expect(d).toBeGreaterThan(420);
    expect(d).toBeLessThan(460);
  });
});

test('searchTokens adds prefixes and caps at 60', () => {
  expect(searchTokens('Galaxy A17')).toEqual(expect.arrayContaining(['galaxy', 'gal', 'gala', 'a17']));
  expect(searchTokens('x'.repeat(200)).length).toBeLessThanOrEqual(60);
});

describe('sample catalog', () => {
  const docs = seedDocuments();

  test('every product category has products, and ids are unique', () => {
    for (const c of PRODUCT_CATEGORIES) expect(SEED_LISTINGS.some((l) => l.categoryId === c.id)).toBe(true);
    expect(new Set(SEED_LISTINGS.map((l) => l.id)).size).toBe(SEED_LISTINGS.length);
  });

  test('every service category has a provider', () => {
    for (const c of SERVICE_CATEGORIES) expect(SEED_PROVIDERS.some((p) => p.serviceCategoryIds.includes(c))).toBe(true);
  });

  test('every document is marked as seed data and public', () => {
    for (const [path, data] of docs) {
      expect(data.seed, path).toBe(true);
      if (path.startsWith('listings/') || path.startsWith('services/')) {
        expect(data.status).toBe('active');
        expect(data.moderation).toEqual({ status: 'ok' });
        expect((data.title as string).length).toBeLessThanOrEqual(140);
      }
      if (path.startsWith('providers/')) expect(data.published).toBe(true);
    }
  });

  test('services belong to a seeded provider in one of its categories', () => {
    for (const [path, data] of docs) {
      if (!path.startsWith('services/')) continue;
      const provider = docs.get(`providers/${data.ownerUid as string}`);
      expect(provider, path).toBeDefined();
      expect(provider!.serviceCategoryIds as string[]).toContain(data.categoryId);
    }
  });

  test('prices are plausible KES amounts', () => {
    for (const l of SEED_LISTINGS) {
      expect(l.price).toBeGreaterThanOrEqual(300);
      expect(l.price).toBeLessThanOrEqual(300_000);
    }
  });
});

test('stock photos point at real sample products and only free Unsplash images', () => {
  const ids = new Set(SEED_LISTINGS.map((l) => l.id));
  for (const id of Object.keys(STOCK_PHOTOS)) expect(ids.has(id), id).toBe(true);
  expect(Object.keys(STOCK_PHOTOS).length).toBeGreaterThanOrEqual(50);
  const docs = seedDocuments();
  for (const l of SEED_LISTINGS) {
    const url = docs.get(`listings/seed-${l.id}`)!.stockImageUrl as string | null;
    if (!STOCK_PHOTOS[l.id]) expect(url).toBeNull();
    else expect(url).toMatch(/^https:\/\/images\.unsplash\.com\/photo-[\w-]+\?/);
  }
});

test('Apple stock photos are only used on Apple products', () => {
  const apple = new Set(['1634403665481-74948d815f03', '1523206489230-c012c64b2b48', '1611186871348-b1ce696e52c9', '1561154464-82e9adf32764', '1606841837239-c5a1a4a07af7', '1546868871-7041f2a55e12']);
  for (const l of SEED_LISTINGS) if (apple.has(STOCK_PHOTOS[l.id])) expect(l.brand, l.id).toBe('Apple');
});
