import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RESERVED_SLUGS, isValidSlug, slugCandidates, slugify } from '../../shared/shopLinks';

describe('slugify', () => {
  it.each([
    ['Iconic Tech Store', 'iconictechstore'],
    ['  Mama Njeri Phones & Repairs ', 'mamanjeriphonesandrepairs'],
    ['Café Électronique', 'cafeelectronique'],
    ['--fix-it--', 'fix-it'],
    ['a'.repeat(60), 'a'.repeat(40)],
  ])('%s -> %s', (input, out) => expect(slugify(input)).toBe(out));
});

describe('isValidSlug', () => {
  it('accepts plain names', () => {
    expect(isValidSlug('iconictechstore')).toBe(true);
    expect(isValidSlug('fix-it-ruiru')).toBe(true);
    expect(isValidSlug('abc')).toBe(true);
  });
  it('refuses short, long, odd or reserved names', () => {
    for (const s of ['ab', 'a'.repeat(41), '-abc', 'abc-', 'a--b', 'Abc', 'ab c', 'a.b', 'admin', 'marketplace', 'sign-in'])
      expect(isValidSlug(s), s).toBe(false);
  });
});

describe('slugCandidates', () => {
  it('tries the name, then name-area, then numbers', () => {
    expect(slugCandidates('Iconic Tech Store', 'Ruiru').slice(0, 3)).toEqual(['iconictechstore', 'iconictechstore-ruiru', 'iconictechstore2']);
  });
  it('makes reserved or tiny names usable', () => {
    expect(slugCandidates('Admin')[0]).toBe('adminshop');
    expect(slugCandidates('!!')).toEqual([]);
  });
});

describe('firestore.rules', () => {
  it('reserves the same names as the app', () => {
    const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
    const list = rules.match(/function reservedShopLinks\(\) \{\s*return \[([^\]]*)\]/)?.[1] ?? '';
    const names = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(names).toEqual([...RESERVED_SLUGS]);
  });
});
