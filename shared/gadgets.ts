import type { DeviceCategoryId, Locale, Verdict } from './diagnostics.js';

/**
 * My Gadgets (docs/data-model.md 3.20): saved gadgets and their check-ups, shared by the app
 * and the server. Pure functions only.
 */

const DAY = 24 * 60 * 60 * 1000;
export const CHECK_EVERY_MS = 30 * DAY;
/** A check-up that fell due longer ago than this gets no more alerts. */
export const CHECK_ALERT_WINDOW_MS = 7 * DAY;
/** firestore.rules has the same cap. Oldest checks drop off. */
export const MAX_CHECKS = 24;

/** Gadgets that have a battery people can read a health figure for. */
export const BATTERY_DEVICES: readonly DeviceCategoryId[] = ['phone', 'laptop', 'tablet', 'smartwatch'];

export type GadgetCheck = {
  /** Milliseconds since 1970. Firestore does not allow server timestamps inside a list. */
  at: number;
  battery: number | null;
  verdict: Verdict | null;
  /** The question this came from; null for a quick check-up. */
  sessionId: string | null;
};

/** "76%", "about 76 %" -> 76. Anything that is not 1 to 100 is null. */
export function parseBattery(text: string | null | undefined): number | null {
  const m = /\d+/.exec(text ?? '');
  const n = m ? Number(m[0]) : 0;
  return n >= 1 && n <= 100 ? n : null;
}

/** Adds a check in date order. The same answer is only counted once. */
export function addCheck(checks: readonly GadgetCheck[], check: GadgetCheck): GadgetCheck[] {
  const others = check.sessionId ? checks.filter((c) => c.sessionId !== check.sessionId) : checks;
  return [...others, check].sort((a, b) => a.at - b.at).slice(-MAX_CHECKS);
}

export type BatteryLevel = 'strong' | 'normal' | 'worn';

export function batteryLevel(percent: number): BatteryLevel {
  return percent >= 90 ? 'strong' : percent >= 80 ? 'normal' : 'worn';
}

export function batteryPoints(checks: readonly GadgetCheck[]): Array<{ at: number; battery: number }> {
  return checks.flatMap((c) => (c.battery == null ? [] : [{ at: c.at, battery: c.battery }]));
}

/** Overall state after a quick check-up, without asking the AI. */
export function quickVerdict(battery: number | null, changed: boolean): Verdict {
  return changed || (battery != null && batteryLevel(battery) === 'worn') ? 'watch' : 'good';
}

export function gadgetName(g: { name?: string | null; brand?: string | null; model?: string | null }): string {
  if (g.name) return g.name;
  const brand = g.brand?.trim() ?? '';
  const model = g.model?.trim() ?? '';
  // "Samsung" + "Samsung A14" should not read "Samsung Samsung A14".
  return model.toLowerCase().startsWith(brand.toLowerCase()) ? model : [brand, model].filter(Boolean).join(' ');
}

/** The phone alert for one person's due check-ups. */
export function checkupAlert(names: readonly string[], locale: Locale): { title: string; body: string } {
  const one = names.length === 1;
  if (locale === 'sw-KE') {
    return {
      title: one ? `Ni wakati wa kuangalia ${names[0]}` : `Gadgets ${names.length} zinahitaji kuangaliwa`,
      body: 'Inachukua sekunde kumi. Ona kama betri imebadilika tangu mara ya mwisho.',
    };
  }
  return {
    title: one ? `Check-up time for your ${names[0]}` : `${names.length} gadgets are due a check-up`,
    body: 'It takes ten seconds. See if the battery has changed since last time.',
  };
}
