import { describe, expect, test } from 'vitest';
import { isOverloaded, withFallback } from '../../server/diagnostics/gemini.js';

describe('isOverloaded', () => {
  test('spots Gemini overload and rate-limit errors', () => {
    expect(isOverloaded(new Error('{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'))).toBe(true);
    expect(isOverloaded(Object.assign(new Error('x'), { status: 429 }))).toBe(true);
    expect(isOverloaded(new Error('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED"}}'))).toBe(true);
  });

  test('does not retry other failures', () => {
    expect(isOverloaded(new Error('This operation was aborted'))).toBe(false);
    expect(isOverloaded(new Error('{"error":{"code":400,"status":"INVALID_ARGUMENT"}}'))).toBe(false);
    expect(isOverloaded(undefined)).toBe(false);
  });
});

describe('withFallback', () => {
  const overloaded = () => Promise.reject(new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}'));
  const hang = (_m: string, signal: AbortSignal) =>
    new Promise<string>((_, reject) => signal.addEventListener('abort', () => reject(new Error('This operation was aborted'))));

  test('moves to the next model when one is overloaded', async () => {
    const tried: string[] = [];
    const out = await withFallback(['a', 'b', 'c'], async (m) => {
      tried.push(m);
      return m === 'a' ? overloaded() : `from ${m}`;
    });
    expect(out).toEqual({ value: 'from b', model: 'b' });
    expect(tried).toEqual(['a', 'b']);
  });

  test('moves on when a model is too slow', async () => {
    const out = await withFallback(['a', 'b'], (m, s) => (m === 'a' ? hang(m, s) : Promise.resolve('ok')), { totalMs: 2000, attemptMs: 50 });
    expect(out.model).toBe('b');
  });

  test('does not try other models for a real error', async () => {
    const tried: string[] = [];
    await expect(
      withFallback(['a', 'b'], async (m) => {
        tried.push(m);
        throw new Error('{"error":{"code":400,"status":"INVALID_ARGUMENT"}}');
      }),
    ).rejects.toThrow('INVALID_ARGUMENT');
    expect(tried).toEqual(['a']);
  });

  test('gives up when the last model fails', async () => {
    await expect(withFallback(['a', 'b'], overloaded)).rejects.toThrow('UNAVAILABLE');
  });
});
