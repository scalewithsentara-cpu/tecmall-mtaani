import { describe, expect, test } from 'vitest';
import { DEVICE_CATEGORIES, LOCALES } from '../../shared/diagnostics.js';
import { composeQuestion, guidedQuestions } from '../../src/features/diagnostics/questions.js';

describe('guided questions', () => {
  test('health and buying have questions for every device, without repeats', () => {
    for (const locale of LOCALES)
      for (const device of DEVICE_CATEGORIES)
        for (const intent of ['health', 'buying'] as const) {
          const ids = guidedQuestions(locale, intent, device).map((q) => q.id);
          expect(ids.length).toBeGreaterThan(0);
          expect(new Set(ids).size).toBe(ids.length);
        }
  });

  test('a TV is not asked for its battery health', () => {
    expect(guidedQuestions('en-KE', 'health', 'tv').map((q) => q.id)).not.toContain('battery');
  });

  test('other kinds of question use the plain text box', () => {
    expect(guidedQuestions('en-KE', 'problem', 'phone')).toEqual([]);
    expect(guidedQuestions('en-KE', null, 'phone')).toEqual([]);
  });
});

describe('composeQuestion', () => {
  const questions = guidedQuestions('en-KE', 'health', 'phone');

  test('writes the answers as plain lines, then the notes', () => {
    const text = composeQuestion('Check its health', questions, { battery: [' 76% '], notice: ['Gets hot', 'Slow or freezes'] }, ' I use it all day. ');
    expect(text).toBe('Check its health\nBattery health: 76%\nHave you noticed any of these: Gets hot, Slow or freezes\nI use it all day.');
  });

  test('leaves out answers the current device or language does not offer', () => {
    const tv = guidedQuestions('en-KE', 'health', 'tv');
    expect(composeQuestion('T', tv, { battery: ['76%'], notice: ['Kinapata joto'] }, '')).toBe('T');
  });
});
