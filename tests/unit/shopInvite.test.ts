import { expect, test } from 'vitest';
import { decodeInvite, encodeInvite, inviteLink } from '../../shared/shopInvite';

test('round-trips a shop invite through the link code', () => {
  const code = encodeInvite({
    name: '  Mobile Phone Shop ', phone: '0707 617017', area: 'Ruiru Town (next to KCB)', city: 'Ruiru',
    sales: true, productCategoryIds: ['phones', 'accessories'],
  });
  expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
  expect(decodeInvite(code)).toEqual({
    name: 'Mobile Phone Shop', phone: '+254707617017', whatsapp: '', area: 'Ruiru Town (next to KCB)', city: 'Ruiru',
    repairs: false, sales: true, serviceCategoryIds: [], productCategoryIds: ['phones', 'accessories'],
  });
});

test('keeps non-English text and drops unknown categories and bad phones', () => {
  const inv = decodeInvite(encodeInvite({ name: 'Fundi wa Simu ✓', phone: '12', repairs: true, serviceCategoryIds: ['phone-repair', 'nope' as never] }));
  expect(inv?.name).toBe('Fundi wa Simu ✓');
  expect(inv?.phone).toBe('');
  expect(inv?.serviceCategoryIds).toEqual(['phone-repair']);
});

test('rejects junk codes and invites without a name', () => {
  expect(decodeInvite('not a code!')).toBeNull();
  expect(decodeInvite('abc')).toBeNull();
  expect(encodeInvite({ name: '  ' })).toBeNull();
});

test('builds the link, preselecting selling for sellers only', () => {
  expect(inviteLink({ name: 'A', sales: true })).toMatch(/^https:\/\/techmtaani\.online\/business\?ref=whatsapp&start=sell&shop=/);
  expect(inviteLink({ name: 'A', repairs: true, sales: true })).not.toContain('start=sell');
});
