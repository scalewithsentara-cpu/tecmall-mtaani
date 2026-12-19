import { describe, expect, it } from 'vitest';
import { fromBnakLink, isBnakMember } from '../../shared/partners';

describe('BNAK partner helpers', () => {
  it('spots member shops', () => {
    expect(isBnakMember({ partners: ['bnak'] })).toBe(true);
    expect(isBnakMember({ partners: [] })).toBe(false);
    expect(isBnakMember({ partners: 'bnak' })).toBe(false);
    expect(isBnakMember({})).toBe(false);
    expect(isBnakMember(null)).toBe(false);
  });

  it('spots sign-ups from the BNAK link', () => {
    expect(fromBnakLink({ business: 'bnak' })).toBe(true);
    expect(fromBnakLink({ business: 'email' })).toBe(false);
    expect(fromBnakLink({ business: null })).toBe(false);
    expect(fromBnakLink(undefined)).toBe(false);
  });
});

describe('BNAK on the public site', () => {
  it('is hidden until the MOU is finalised', async () => {
    const { BNAK_PUBLIC, showBnakBadge } = await import('../../shared/partners');
    expect(BNAK_PUBLIC).toBe(false);
    expect(showBnakBadge({ partners: ['bnak'] })).toBe(false);
  });
});
