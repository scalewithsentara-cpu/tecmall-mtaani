import { beforeEach, expect, test } from 'vitest';
import { captureRef, savedRef } from '../../src/lib/signupSource';

const store = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as Storage;

beforeEach(() => store.clear());

test('remembers the ?ref= link for 60 days', () => {
  captureRef('?ref=email');
  expect(savedRef()).toBe('email');
  expect(savedRef(Date.now() + 61 * 24 * 60 * 60 * 1000)).toBeNull();
});

test('ignores pages without a ref, and junk refs', () => {
  captureRef('?ref=email');
  captureRef('?tab=services');
  captureRef('?ref=<b>');
  expect(savedRef()).toBe('email');
});
