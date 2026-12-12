import { describe, expect, test } from 'vitest';
import { aiReplyOk, clock, hoursStatus, instantNote, moneyIn, readAutoReplySettings } from '../../shared/autoReply';

// 2026-12-14 is a Monday. 07:00 UTC = 10:00 in Nairobi.
const at = (iso: string) => new Date(iso);
const hours = { mon: '08:00-18:00', tue: '08:00-18:00', sat: '09:30-15:00' };

describe('hoursStatus (Nairobi time)', () => {
  test('open now', () => expect(hoursStatus(hours, at('2026-12-14T07:00:00Z'))).toEqual({ open: true, closesAt: '6 PM' }));
  test('before opening today', () => expect(hoursStatus(hours, at('2026-12-14T03:00:00Z'))).toEqual({ open: false, opensAt: '8 AM', day: 'today' }));
  test('after closing: tomorrow', () => expect(hoursStatus(hours, at('2026-12-14T16:00:00Z'))).toEqual({ open: false, opensAt: '8 AM', day: 'tomorrow' }));
  test('skips closed days', () => expect(hoursStatus(hours, at('2026-12-15T16:00:00Z'))).toEqual({ open: false, opensAt: '9:30 AM', day: 'on Saturday' }));
  test('no hours, bad hours', () => {
    expect(hoursStatus(undefined, new Date())).toBeNull();
    expect(hoursStatus({ mon: 'all day' }, new Date())).toBeNull();
  });
  test('clock', () => expect([clock(0), clock(12 * 60), clock(13 * 60 + 5)]).toEqual(['12 AM', '12 PM', '1:05 PM']));
});

describe('instantNote', () => {
  test('uses only what the shop published, and promises a personal reply', () => {
    const text = instantNote({
      customer: 'Amina Wanjiru',
      shop: 'YTech',
      hours: { open: true, closesAt: '6 PM' },
      listing: { title: 'Samsung A15', price: 18500, availability: 'in_stock' },
      prices: true,
    });
    expect(text).toContain('Hi Amina, thanks for your message to YTech.');
    expect(text).toContain('YTech is open now until 6 PM.');
    expect(text).toContain('The Samsung A15 is listed at KES 18,500 and marked in stock on TechMtaani.');
    expect(text).toContain('YTech will reply to you here personally');
  });
  test('leaves out the price when the shop turned prices off, and works with nothing set', () => {
    const text = instantNote({ customer: 'Guest', shop: 'YTech', hours: null, listing: { title: 'Samsung A15', price: 18500 }, prices: false });
    expect(text).not.toMatch(/KES|18,500|Guest/);
    expect(text.startsWith('Hi, thanks for your message to YTech.')).toBe(true);
  });
});

describe('aiReplyOk', () => {
  test('finds money in common Kenyan forms', () => {
    expect(moneyIn('KES 18,500 or Ksh 2500, sh. 1,200 and 300/- or 450 bob')).toEqual([18500, 2500, 1200, 300, 450]);
  });
  test('accepts published prices only', () => {
    expect(aiReplyOk('Yes, the Samsung A15 is listed at KES 18,500.', [18500])).toBe(true);
    expect(aiReplyOk('We can do it for KES 15,000.', [18500])).toBe(false);
    expect(aiReplyOk('Yes, it is available in black and blue, the shop will confirm colours.', [])).toBe(true);
  });
  test('refuses phone numbers, links and very long replies', () => {
    expect(aiReplyOk('Call us on 0712345678 now.', [])).toBe(false);
    expect(aiReplyOk('See www.example.com for more.', [])).toBe(false);
    expect(aiReplyOk('a'.repeat(800), [])).toBe(false);
  });
});

test('settings default to on, AI on, prices on', () => {
  expect(readAutoReplySettings(undefined)).toEqual({ enabled: true, ai: true, prices: true, faq: '' });
  expect(readAutoReplySettings({ enabled: false, faq: 3 })).toMatchObject({ enabled: false, ai: true, faq: '' });
});
