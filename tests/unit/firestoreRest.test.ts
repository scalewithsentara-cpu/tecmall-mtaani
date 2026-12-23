import { expect, test } from 'vitest';
import { fromRestFields } from '../../shared/firestoreRest';

test('turns REST values into plain ones, empty lists and maps included', () => {
  expect(
    fromRestFields({
      locale: { stringValue: 'en-KE' },
      empty: { stringValue: '' },
      off: { booleanValue: false },
      order: { integerValue: '0' },
      score: { doubleValue: 1.5 },
      safetyWarning: { nullValue: null },
      createdAt: { timestampValue: '2026-12-23T10:16:00Z' },
      findings: { arrayValue: {} },
      steps: { arrayValue: { values: [{ mapValue: { fields: { order: { integerValue: '1' }, text: { stringValue: 'Try' } } } }] } },
      device: { mapValue: {} },
    }),
  ).toEqual({
    locale: 'en-KE',
    empty: '',
    off: false,
    order: 0,
    score: 1.5,
    safetyWarning: null,
    createdAt: '2026-12-23T10:16:00Z',
    findings: [],
    steps: [{ order: 1, text: 'Try' }],
    device: {},
  });
  expect(fromRestFields(undefined)).toEqual({});
});
