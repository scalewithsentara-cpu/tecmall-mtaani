import { Timestamp, type DocumentSnapshot } from 'firebase-admin/firestore';
import { toLocale } from '../../shared/diagnostics.js';
import { CHECK_ALERT_WINDOW_MS, checkupAlert, gadgetName } from '../../shared/gadgets.js';
import { sendTo, vapidKeys } from '../push/push.js';
import type { ReminderDeps } from './reminders.js';

/**
 * My Gadgets check-up alerts, run with the other reminders (GET /api/reminders). Each person
 * gets one alert for everything that is due. `remindedFor` keeps the due date that was
 * announced, so a check-up is announced once and the next month's is announced again.
 */
export async function runCheckups(deps: ReminderDeps): Promise<{ due: number; people: number; sent: number }> {
  const { db } = deps;
  const now = deps.now?.() ?? Date.now();
  // One field, so no composite index is needed.
  const snap = await db
    .collection('gadgets')
    .where('nextCheckAt', '>=', Timestamp.fromMillis(now - CHECK_ALERT_WINDOW_MS))
    .where('nextCheckAt', '<=', Timestamp.fromMillis(now))
    .get();

  const byPerson = new Map<string, DocumentSnapshot[]>();
  let due = 0;
  for (const g of snap.docs) {
    const next = g.get('nextCheckAt') as Timestamp;
    if (g.get('remindersOff') === true || (g.get('remindedFor') as Timestamp | undefined)?.isEqual(next)) continue;
    due++;
    const uid = g.get('uid') as string;
    byPerson.set(uid, [...(byPerson.get(uid) ?? []), g]);
  }
  if (!due) return { due: 0, people: 0, sent: 0 };

  const keys = await vapidKeys(deps);
  let sent = 0;
  for (const [uid, gadgets] of byPerson) {
    const alert = checkupAlert(gadgets.map((g) => gadgetName(g.data()!)), toLocale(gadgets[0].get('locale')));
    const payload = JSON.stringify({
      title: alert.title.slice(0, 80),
      body: alert.body,
      url: gadgets.length === 1 ? `/gadgets/${gadgets[0].id}` : '/gadgets',
      tag: 'gadget-checkup',
    });
    sent += await sendTo(deps, uid, payload, keys);
    const batch = db.batch();
    for (const g of gadgets) batch.update(g.ref, { remindedFor: g.get('nextCheckAt') });
    await batch.commit();
  }
  return { due, people: byPerson.size, sent };
}
