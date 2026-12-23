import { expect, test } from 'vitest';
import { askStats, rangeStart, toAskRow } from '../../shared/askStats.js';

const at = (iso: string) => Date.parse(iso);
const NOW = at('2026-12-23T10:00:00Z');
const row = (id: string, iso: string, d: Record<string, unknown> = {}) => toAskRow(id, { uid: 'a', status: 'completed', ...d }, at(iso));

test('the kind is what the AI answered, then what was picked, then a problem', () => {
  expect(row('1', '2026-12-23T09:00:00Z', { intent: 'health', result: { intent: 'buying' } }).kind).toBe('buying');
  expect(row('2', '2026-12-23T09:00:00Z', { intent: 'health', status: 'failed' }).kind).toBe('health');
  expect(row('3', '2026-12-23T09:00:00Z', { result: { summary: 'old answer' } }).kind).toBe('problem');
});

test('days follow Kenyan midnight, and empty days are kept', () => {
  // 21:30 UTC on the 22nd is 00:30 on the 23rd in Nairobi.
  const s = askStats([row('1', '2026-12-22T21:30:00Z'), row('2', '2026-12-22T20:30:00Z'), row('3', '2026-12-10T09:00:00Z')], 7, NOW);
  expect(s.days.map((d) => d.count)).toEqual([0, 0, 0, 0, 0, 1, 1]);
  expect(s.questions).toBe(2);
  expect(rangeStart(7, NOW)).toBe(at('2026-12-16T21:00:00Z'));
  expect(s.days[0]!.at).toBe(rangeStart(7, NOW));
});

test('counts people once, and what happened after the answer', () => {
  const s = askStats(
    [
      row('1', '2026-12-23T09:00:00Z', { feedback: { helpful: true }, device: { categoryId: 'phone', brand: 'Tecno', model: null } }),
      row('2', '2026-12-23T09:00:00Z', { feedback: { helpful: false }, outcome: { status: 'pending', enquiryId: 'e1' }, device: { categoryId: 'phone' } }),
      row('3', '2026-12-23T09:00:00Z', { uid: 'b', status: 'failed', device: { categoryId: 'spaceship' } }),
    ],
    7,
    NOW,
  );
  expect(s).toMatchObject({ questions: 3, people: 2, answered: 2, failed: 1, helpfulYes: 1, helpfulTotal: 2, messagedShop: 1 });
  expect(s.devices).toEqual([{ id: 'phone', count: 2 }, { id: null, count: 1 }]);
});
