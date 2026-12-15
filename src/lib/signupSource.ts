import { cleanRef } from '../../shared/invites';

/**
 * Remembers which link brought someone to TechMtaani (?ref=email on
 * techmtaani.online/business?ref=email), so it survives signing in and is sent with the
 * welcome email call when they sign up. Kept on this device for 60 days.
 */
const KEY = 'tm_ref';
const KEEP_MS = 60 * 24 * 60 * 60 * 1000;

export function captureRef(search: string = typeof location === 'undefined' ? '' : location.search): void {
  const ref = cleanRef(new URLSearchParams(search).get('ref'));
  if (!ref) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ref, at: Date.now() }));
  } catch {
    // Private mode or storage full: tracking is a nice-to-have.
  }
  onCapture?.(ref);
}

/** Set by main.tsx to count the visit (kept out of here so tests need no Firebase). */
let onCapture: ((ref: string) => void) | undefined;
export function onRefCaptured(fn: (ref: string) => void): void {
  onCapture = fn;
}

export function savedRef(now = Date.now()): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const { ref, at } = JSON.parse(raw) as { ref?: unknown; at?: unknown };
    if (typeof at !== 'number' || now - at > KEEP_MS) return null;
    return cleanRef(ref);
  } catch {
    return null;
  }
}
