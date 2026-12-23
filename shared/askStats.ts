import { DEVICE_CATEGORIES, INTENTS, type DeviceCategoryId, type Intent } from './diagnostics.js';

/**
 * Admin > Ask usage: turns saved questions (diagnosticSessions) into the numbers on the
 * page. Pure, so it can be tested without Firestore.
 */

export type AskRow = {
  id: string;
  uid: string;
  at: number;
  /** What the AI decided was asked, else what the person picked, else a problem (all were before 2026-12-23). */
  kind: Intent;
  device: DeviceCategoryId | null;
  deviceName: string;
  question: string;
  answered: boolean;
  failed: boolean;
  helpful: boolean | null;
  /** They went on to message a shop about it. */
  messagedShop: boolean;
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Kenya is UTC+3 all year, so days start at midnight in Nairobi. */
const kenyaDay = (ms: number) => Math.floor((ms + 3 * HOUR) / DAY);
const dayStart = (day: number) => day * DAY - 3 * HOUR;

/** Midnight in Nairobi at the start of the last `days` days, today included. */
export function rangeStart(days: number, now: number): number {
  return dayStart(kenyaDay(now) - days + 1);
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Reads one saved question. `at` is its createdAt in ms. */
export function toAskRow(id: string, d: Record<string, any>, at: number): AskRow { // eslint-disable-line @typescript-eslint/no-explicit-any
  const kind = [d.result?.intent, d.intent].find((k) => INTENTS.includes(k)) as Intent | undefined;
  const device = d.device?.categoryId;
  return {
    id,
    uid: text(d.uid),
    at,
    kind: kind ?? 'problem',
    device: DEVICE_CATEGORIES.includes(device) ? device : null,
    deviceName: [text(d.device?.brand), text(d.device?.model)].filter(Boolean).join(' '),
    question: text(d.problem),
    answered: d.status === 'completed',
    failed: d.status === 'failed',
    helpful: typeof d.feedback?.helpful === 'boolean' ? d.feedback.helpful : null,
    messagedShop: Boolean(d.outcome?.enquiryId),
  };
}

export type AskStats = {
  questions: number;
  people: number;
  answered: number;
  failed: number;
  helpfulYes: number;
  helpfulTotal: number;
  messagedShop: number;
  /** Every day in the range, oldest first, empty days included. */
  days: { at: number; count: number }[];
  kinds: { id: Intent; count: number }[];
  /** Most asked about first; null = they did not say. */
  devices: { id: DeviceCategoryId | null; count: number }[];
};

export function askStats(rows: AskRow[], days: number, now: number): AskStats {
  const today = kenyaDay(now);
  const first = today - days + 1;
  const perDay = new Array<number>(days).fill(0);
  const kinds = new Map<Intent, number>();
  const devices = new Map<DeviceCategoryId | null, number>();
  const people = new Set<string>();
  const s = { questions: 0, answered: 0, failed: 0, helpfulYes: 0, helpfulTotal: 0, messagedShop: 0 };
  for (const r of rows) {
    // A phone clock slightly behind the server can put a new question "tomorrow".
    const i = Math.min(kenyaDay(r.at), today) - first;
    if (i < 0) continue;
    perDay[i]!++;
    s.questions++;
    people.add(r.uid);
    kinds.set(r.kind, (kinds.get(r.kind) ?? 0) + 1);
    devices.set(r.device, (devices.get(r.device) ?? 0) + 1);
    if (r.answered) s.answered++;
    if (r.failed) s.failed++;
    if (r.helpful !== null) s.helpfulTotal++;
    if (r.helpful) s.helpfulYes++;
    if (r.messagedShop) s.messagedShop++;
  }
  return {
    ...s,
    people: people.size,
    days: perDay.map((count, i) => ({ at: dayStart(first + i), count })),
    kinds: INTENTS.map((id) => ({ id, count: kinds.get(id) ?? 0 })),
    devices: [...devices].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count),
  };
}
