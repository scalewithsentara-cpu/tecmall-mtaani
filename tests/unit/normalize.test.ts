import { describe, expect, test } from 'vitest';
import { DISCLAIMERS } from '../../shared/diagnostics.js';
import { InvalidModelOutput, normalizeResult, parseModelJson } from '../../server/diagnostics/normalize.js';

const opts = { model: 'test-model', locale: 'en-KE' as const };

const good = {
  inScope: true,
  summary: 'Probably the charging port.',
  possibleCauses: [
    { title: 'Lint in port', likelihood: 'high', kind: 'hardware', explanation: 'Common.' },
    { title: 'Cable', likelihood: 'medium', kind: 'hardware', explanation: '' },
  ],
  steps: [
    { text: 'Try another cable', risk: 'safe' },
    { text: 'Clean the port', risk: 'caution' },
  ],
  safetyWarning: null,
  followUpQuestions: [],
  recommendProfessional: false,
  suggestedServiceCategoryIds: ['charging-port-repair'],
  confidence: 'high',
};

describe('normalizeResult', () => {
  test('keeps a well-formed answer and numbers the steps', () => {
    const r = normalizeResult(good, opts);
    expect(r.confidence).toBe('high');
    expect(r.steps.map((s) => s.order)).toEqual([1, 2]);
    expect(r.model).toBe('test-model');
  });

  test('always uses our disclaimer, in the session language', () => {
    expect(normalizeResult({ ...good, disclaimer: 'Trust me' }, opts).disclaimer).toBe(DISCLAIMERS['en-KE']);
    expect(normalizeResult(good, { ...opts, locale: 'sw-KE' }).disclaimer).toBe(DISCLAIMERS['sw-KE']);
  });

  test('no causes means low confidence, whatever the model claimed', () => {
    expect(normalizeResult({ ...good, possibleCauses: [] }, opts).confidence).toBe('low');
  });

  test('high confidence without a high-likelihood cause is stepped down', () => {
    const causes = good.possibleCauses.map((c) => ({ ...c, likelihood: 'medium' }));
    expect(normalizeResult({ ...good, possibleCauses: causes }, opts).confidence).toBe('medium');
  });

  test('a safety warning forces a professional recommendation', () => {
    const r = normalizeResult({ ...good, safetyWarning: 'Battery is swollen. Stop charging it.' }, opts);
    expect(r.recommendProfessional).toBe(true);
  });

  test('drops unknown service categories and bad enum values', () => {
    const r = normalizeResult(
      {
        ...good,
        suggestedServiceCategoryIds: ['charging-port-repair', 'hack-the-planet', 'charging-port-repair'],
        possibleCauses: [{ title: 'X', likelihood: 'certain', kind: 'magic', explanation: 'y' }],
        steps: [{ text: 'Do it', risk: 'none' }],
        confidence: 'absolute',
      },
      opts,
    );
    expect(r.suggestedServiceCategoryIds).toEqual(['charging-port-repair']);
    expect(r.possibleCauses[0]).toMatchObject({ likelihood: 'low', kind: 'unknown' });
    expect(r.steps[0].risk).toBe('caution'); // unknown risk is treated as the careful option
    expect(r.confidence).toBe('low');
  });

  test('caps list lengths and clips long text', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ text: 'x'.repeat(900) + i, risk: 'safe' }));
    const r = normalizeResult({ ...good, steps: many, followUpQuestions: ['a', 'b', 'c', 'd'] }, opts);
    expect(r.steps).toHaveLength(7);
    expect(r.steps[0].text.length).toBeLessThanOrEqual(500);
    expect(r.followUpQuestions).toHaveLength(3);
  });

  test('out of scope answers carry no causes or steps', () => {
    const r = normalizeResult({ ...good, inScope: false, summary: 'That is a recipe question.' }, opts);
    expect(r.inScope).toBe(false);
    expect(r.possibleCauses).toEqual([]);
    expect(r.steps).toEqual([]);
  });

  test('rejects output with no summary', () => {
    expect(() => normalizeResult({ ...good, summary: ' ' }, opts)).toThrow(InvalidModelOutput);
    expect(() => normalizeResult(null, opts)).toThrow(InvalidModelOutput);
  });
});

describe('parseModelJson', () => {
  test('parses plain and fenced JSON', () => {
    expect(parseModelJson('{"a":1}')).toEqual({ a: 1 });
    expect(parseModelJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });
  test('rejects empty or non-JSON text', () => {
    expect(() => parseModelJson(undefined)).toThrow(InvalidModelOutput);
    expect(() => parseModelJson('Sorry, I cannot help')).toThrow(InvalidModelOutput);
  });
});
