import { describe, expect, test } from 'vitest';
import { isOverloaded } from '../../server/diagnostics/gemini.js';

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
