import { describe, expect, test } from 'vitest';
import { MAX_CHECKS, addCheck, batteryLevel, batteryPoints, gadgetName, parseBattery, quickVerdict, type GadgetCheck } from '../../shared/gadgets';

const check = (at: number, extra: Partial<GadgetCheck> = {}): GadgetCheck => ({ at, battery: null, verdict: null, sessionId: null, ...extra });

describe('parseBattery', () => {
  test.each([
    ['76%', 76], ['about 81 %', 81], ['100', 100], ['0', null], ['140', null], ['', null], ['not sure', null], [undefined, null],
  ])('%s -> %s', (text, want) => expect(parseBattery(text)).toBe(want));
});

describe('addCheck', () => {
  test('keeps date order and counts one answer once', () => {
    const checks = addCheck(addCheck([check(5)], check(9, { sessionId: 's1', battery: 80 })), check(3));
    expect(checks.map((c) => c.at)).toEqual([3, 5, 9]);
    expect(addCheck(checks, check(9, { sessionId: 's1', battery: 79 })).filter((c) => c.sessionId === 's1')).toEqual([check(9, { sessionId: 's1', battery: 79 })]);
  });
  test('drops the oldest past the cap', () => {
    const full = Array.from({ length: MAX_CHECKS }, (_, i) => check(i));
    const next = addCheck(full, check(100));
    expect(next).toHaveLength(MAX_CHECKS);
    expect(next[0].at).toBe(1);
  });
});

test('battery words follow the 80% line', () => {
  expect([95, 90, 89, 80, 79].map(batteryLevel)).toEqual(['strong', 'strong', 'normal', 'normal', 'worn']);
  expect(quickVerdict(76, false)).toBe('watch');
  expect(quickVerdict(null, false)).toBe('good');
  expect(quickVerdict(95, true)).toBe('watch');
  expect(batteryPoints([check(1), check(2, { battery: 90 })])).toEqual([{ at: 2, battery: 90 }]);
});

test('names read naturally', () => {
  expect(gadgetName({ name: "Mum's phone", brand: 'Tecno' })).toBe("Mum's phone");
  expect(gadgetName({ brand: 'Apple', model: 'iPhone 12' })).toBe('Apple iPhone 12');
  expect(gadgetName({ brand: 'Samsung', model: 'Samsung A14' })).toBe('Samsung A14');
  expect(gadgetName({ brand: null, model: 'Spark 20' })).toBe('Spark 20');
});
