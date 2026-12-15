import { collection, doc, getDocs, increment, query, setDoc, where } from 'firebase/firestore';
import { db } from './firebase';
import { savedRef } from './signupSource';
import { cleanRef } from '../../shared/invites';

/**
 * Counts what people who arrived through a ?ref= link go on to do, per link and day, so
 * /admin can show which stage, group or invite brings customers (docs/data-model.md 3.19).
 * One count per device, link, kind and day. Fire and forget: never gets in the way.
 */
export type RefCounter = 'visits' | 'checks' | 'enquiries';
const DAY = 86_400_000;
const today = () => Math.floor(Date.now() / DAY);

export function countRef(kind: RefCounter, ref: string | null = savedRef()): void {
  const clean = cleanRef(ref);
  if (!db || !clean) return;
  const day = today();
  const seen = `tm_rs_${clean}_${kind}_${day}`;
  try {
    if (localStorage.getItem(seen)) return;
    localStorage.setItem(seen, '1');
  } catch {
    // Private mode: count anyway.
  }
  void setDoc(doc(db, 'refStats', `${clean}_${day}`), { ref: clean, day, [kind]: increment(1) }, { merge: true }).catch(() => undefined);
}

export type RefTotals = { ref: string; visits: number; checks: number; enquiries: number; lastDay: number };

/** Admin only: totals per link over the last `days` days, busiest first. */
export async function loadRefTotals(days = 30): Promise<RefTotals[]> {
  if (!db) return [];
  const snap = await getDocs(query(collection(db, 'refStats'), where('day', '>=', today() - days + 1)));
  const byRef = new Map<string, RefTotals>();
  for (const d of snap.docs) {
    const v = d.data();
    const ref = cleanRef(v.ref);
    if (!ref) continue;
    const t = byRef.get(ref) ?? { ref, visits: 0, checks: 0, enquiries: 0, lastDay: 0 };
    t.visits += Number(v.visits) || 0;
    t.checks += Number(v.checks) || 0;
    t.enquiries += Number(v.enquiries) || 0;
    t.lastDay = Math.max(t.lastDay, Number(v.day) || 0);
    byRef.set(ref, t);
  }
  return [...byRef.values()].sort((a, b) => b.enquiries - a.enquiries || b.checks - a.checks || b.visits - a.visits);
}
