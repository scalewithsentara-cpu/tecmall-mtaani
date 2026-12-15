import { decodeInvite, type ShopInvite } from '../../shared/shopInvite';

/**
 * Remembers a pre-filled shop invite (?shop= on techmtaani.online/business) on this
 * device, so the details survive signing in. Cleared once the business is saved.
 */
const KEY = 'tm_shop';
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

export function captureInvite(search: string = typeof location === 'undefined' ? '' : location.search): void {
  const code = new URLSearchParams(search).get('shop');
  if (!decodeInvite(code)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
  } catch {
    // Private mode: the link itself still pre-fills the form on this visit.
  }
}

export function savedInvite(now = Date.now()): ShopInvite | null {
  try {
    const fromUrl = typeof location === 'undefined' ? null : decodeInvite(new URLSearchParams(location.search).get('shop'));
    if (fromUrl) return fromUrl;
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const { code, at } = JSON.parse(raw) as { code?: string; at?: unknown };
    if (typeof at !== 'number' || now - at > KEEP_MS) return null;
    return decodeInvite(code);
  } catch {
    return null;
  }
}

export function clearInvite(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
