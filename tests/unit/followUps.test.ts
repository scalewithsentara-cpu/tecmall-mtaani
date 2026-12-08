import { describe, expect, test } from 'vitest';
import { addMonths, customerAlert, dueFollowUps, followUpMessage, warrantyEnd } from '../../shared/followUps';

const DAY = 24 * 60 * 60 * 1000;
const t0 = Date.UTC(2026, 11, 2, 9);
const job = (extra: Partial<Parameters<typeof dueFollowUps>[0]> = {}) => ({ createdAt: t0, warrantyEndsAt: null, checkAt: null, followedUp: [], ...extra });

describe('dueFollowUps', () => {
  test('thank-you is due from the next day for a week', () => {
    expect(dueFollowUps(job(), t0 + 2 * 60 * 60 * 1000)).toEqual([]);
    expect(dueFollowUps(job(), t0 + DAY)).toEqual(['thanks']);
    expect(dueFollowUps(job(), t0 + 8 * DAY)).toEqual([]);
  });

  test('warranty is due in its last week; check from its date for a month', () => {
    const j = job({ createdAt: t0 - 60 * DAY, warrantyEndsAt: t0 + 5 * DAY, checkAt: t0 - DAY });
    expect(dueFollowUps(j, t0)).toEqual(['warranty', 'check']);
    expect(dueFollowUps({ ...j, warrantyEndsAt: t0 + 10 * DAY }, t0)).toEqual(['check']);
    expect(dueFollowUps({ ...j, checkAt: t0 - 40 * DAY, warrantyEndsAt: t0 - DAY }, t0)).toEqual([]);
  });

  test('done follow-ups and switched-off reminders drop out', () => {
    expect(dueFollowUps(job({ followedUp: ['thanks'] }), t0 + DAY)).toEqual([]);
    expect(dueFollowUps(job({ remindersOff: true }), t0 + DAY)).toEqual([]);
  });
});

test('warranty and check dates', () => {
  expect(warrantyEnd(t0, 0)).toBeNull();
  expect(warrantyEnd(t0, 30)).toBe(t0 + 30 * DAY);
  expect(new Date(addMonths(t0, 6)).getUTCMonth()).toBe(5);
});

test('messages greet by first name, name the shop and let the customer say stop', () => {
  const m = { customerName: 'Amina Wanjiru', shopName: 'Pat Repairs', device: 'Samsung A14', warrantyEndsAt: Date.UTC(2026, 11, 20, 9), checkNote: 'battery health', reviewLink: 'https://techmtaani.online/nearby/review/j1?s=pat&k=abc' };
  const thanks = followUpMessage('thanks', m);
  expect(thanks).toMatch(/^Hello Amina, this is Pat Repairs\./);
  expect(thanks).toContain(m.reviewLink);
  expect(followUpMessage('warranty', m)).toContain('ends on 20 Dec');
  expect(followUpMessage('check', m)).toContain('(battery health)');
  for (const k of ['thanks', 'warranty', 'check'] as const) expect(followUpMessage(k, m)).toContain('Reply STOP');
  expect(customerAlert('warranty', m).title).toBe('Your Samsung A14 warranty ends on 20 Dec');
});
