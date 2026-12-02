import { describe, expect, it } from 'vitest';
import { newestLinks, pickNewShops, type ShopProfile } from '../../shared/newShops';

const p = (o: Partial<ShopProfile> & { id: string }): ShopProfile => ({
  kind: 'provider',
  displayName: o.id.toUpperCase(),
  verified: true,
  createdAt: 1000,
  ...o,
});

describe('pickNewShops', () => {
  it('keeps only verified, real shops, newest first', () => {
    const shops = pickNewShops([
      p({ id: 'old', createdAt: 100 }),
      p({ id: 'new', createdAt: 900 }),
      p({ id: 'unverified', verified: false, createdAt: 999 }),
      p({ id: 'techmall', kind: 'seller', createdAt: 999 }),
      p({ id: 'seed-x', createdAt: 999 }),
      p({ id: 'flagged', seed: true, createdAt: 999 }),
    ]);
    expect(shops.map((s) => s.id)).toEqual(['new', 'old']);
  });

  it('merges a repair profile and a seller profile of the same business', () => {
    const [shop] = pickNewShops([
      p({ id: 'a', kind: 'seller', displayName: 'Seller name', photoUrls: ['photo.jpg'], createdAt: 500 }),
      p({ id: 'a', kind: 'provider', displayName: 'Repair name', photoURL: 'logo.png', createdAt: 600 }),
    ]);
    expect(shop).toMatchObject({ name: 'Repair name', image: 'photo.jpg', logo: 'logo.png', repairPage: true, createdAt: 500 });
    expect(shop.tagline).toBe('Repairs and gadget sales');
  });

  it('uses the headline, then the logo when there is no photo', () => {
    const [shop] = pickNewShops([p({ id: 'b', kind: 'seller', headline: ' Phones and spares ', photoURL: 'logo.png' })]);
    expect(shop).toMatchObject({ tagline: 'Phones and spares', image: 'logo.png', repairPage: false });
  });

  it('caps the list', () => {
    const many = Array.from({ length: 12 }, (_, i) => p({ id: `s${i}`, createdAt: i }));
    expect(pickNewShops(many, 8)).toHaveLength(8);
  });
});

describe('newestLinks', () => {
  it('picks the newest name per owner', () => {
    const map = newestLinks([
      { slug: 'first', ownerUid: 'u', createdAt: 1 },
      { slug: 'second', ownerUid: 'u', createdAt: 2 },
      { slug: 'other', ownerUid: 'v', createdAt: 1 },
    ]);
    expect(Object.fromEntries(map)).toEqual({ u: 'second', v: 'other' });
  });
});
