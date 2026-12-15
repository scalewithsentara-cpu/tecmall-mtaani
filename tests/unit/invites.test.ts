import { expect, test } from 'vitest';
import { cleanRef, inviteMatcher, parseInviteEmails } from '../../shared/invites';

test('cleanRef keeps short safe link tags only', () => {
  expect(cleanRef('email')).toBe('email');
  expect(cleanRef(' Email-Followup ')).toBe('email-followup');
  expect(cleanRef('')).toBeNull();
  expect(cleanRef('<script>')).toBeNull();
  expect(cleanRef('x'.repeat(40))).toBeNull();
  expect(cleanRef(42)).toBeNull();
});

test('parseInviteEmails pulls addresses out of pasted text', () => {
  expect(parseInviteEmails('Info@Shop.co.ke\nsales@unitech.co.ke, info@shop.co.ke; not an email\n"Jane" <jane@gmail.com>')).toEqual([
    'info@shop.co.ke',
    'jane@gmail.com',
    'sales@unitech.co.ke',
  ]);
  expect(parseInviteEmails('')).toEqual([]);
});

test('inviteMatcher matches the address or a shared company domain, never a free mail domain', () => {
  const invited = inviteMatcher(['info@shop.co.ke', 'fixit@gmail.com']);
  expect(invited('INFO@shop.co.ke')).toBe(true);
  expect(invited('jane@shop.co.ke')).toBe(true);
  expect(invited('fixit@gmail.com')).toBe(true);
  expect(invited('someone@gmail.com')).toBe(false);
  expect(invited('jane@othershop.co.ke')).toBe(false);
  expect(invited(null)).toBe(false);
});

test('group links get a short, safe ?ref= code', async () => {
  const { groupRef, groupLink } = await import('../../shared/invites');
  expect(groupRef('Ruiru Town Stage')).toBe('ruiru-town-stage');
  expect(groupRef('  St. Mary\'s Church — Youth!! ')).toBe('st-mary-s-church-youth');
  expect(groupRef('A very long group name that keeps going and going')).toBe('a-very-long-group-name-that-keep');
  expect(groupRef('!!!')).toBeNull();
  expect(groupLink('ruiru-town-stage', 'check')).toBe('https://techmtaani.online/diagnostics?ref=ruiru-town-stage');
});
