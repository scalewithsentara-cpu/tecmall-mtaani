import { FieldValue, Timestamp, type DocumentSnapshot } from 'firebase-admin/firestore';
import { sendTo, vapidKeys, type PushDeps } from '../push/push.js';
import {
  CHECK_WINDOW,
  THANKS_AFTER,
  THANKS_UNTIL,
  WARRANTY_NOTICE,
  customerAlert,
  type FollowUpKind,
} from '../../shared/followUps.js';

/**
 * Daily repeat-customer reminders (GET /api/reminders, run once a day by Vercel Cron).
 *
 * For every job or sale a shop recorded (jobs collection, docs/data-model.md 3.17) it finds
 * the follow-ups that just fell due: thank-you and review request the day after, warranty
 * ending within a week, and a service check. Then, at most once per job and kind:
 *   - a customer with a TechMtaani account gets a free phone alert from TechMtaani;
 *   - each shop with something new to do gets one alert pointing to its follow-up list,
 *     where it messages walk-in customers on WhatsApp from its own phone.
 * What was sent is kept on the job (reminded.<kind>), so running it twice sends nothing new.
 */

export type ReminderDeps = Omit<PushDeps, 'verify'> & { now?: () => number };
type Result = { status: number; body: Record<string, unknown> };

const DAY = 24 * 60 * 60 * 1000;

export async function runReminders(deps: ReminderDeps): Promise<Result> {
  const { db } = deps;
  const now = deps.now?.() ?? Date.now();
  const ts = (ms: number) => Timestamp.fromMillis(ms);

  // Three single-field range queries: no composite index needed.
  const [thanks, warranty, check] = await Promise.all([
    db.collection('jobs').where('createdAt', '>=', ts(now - THANKS_UNTIL)).where('createdAt', '<=', ts(now - THANKS_AFTER)).get(),
    db.collection('jobs').where('warrantyEndsAt', '>=', ts(now)).where('warrantyEndsAt', '<=', ts(now + WARRANTY_NOTICE)).get(),
    db.collection('jobs').where('checkAt', '>=', ts(now - CHECK_WINDOW)).where('checkAt', '<=', ts(now)).get(),
  ]);

  const due: Array<{ job: DocumentSnapshot; kind: FollowUpKind }> = [];
  const add = (docs: DocumentSnapshot[], kind: FollowUpKind) => {
    for (const job of docs) {
      if (job.get('remindersOff') === true) continue;
      if (job.get(`reminded.${kind}`)) continue;
      if (((job.get('followedUp') as string[] | undefined) ?? []).includes(kind)) continue;
      due.push({ job, kind });
    }
  };
  add(warranty.docs, 'warranty');
  add(check.docs, 'check');
  add(thanks.docs, 'thanks');
  if (!due.length) return { status: 200, body: { ok: true, due: 0, customers: 0, shops: 0 } };

  const keys = await vapidKeys(deps);
  let customers = 0;
  const shops = new Map<string, number>();
  for (const { job, kind } of due) {
    const customerUid = job.get('customerUid') as string | null;
    if (customerUid) {
      const alert = customerAlert(kind, {
        customerName: job.get('customerName') ?? '',
        shopName: job.get('shopName') ?? 'The shop',
        device: job.get('device') ?? 'device',
        warrantyEndsAt: (job.get('warrantyEndsAt') as Timestamp | null)?.toMillis() ?? null,
        checkNote: job.get('checkNote') ?? null,
      });
      const url = kind === 'thanks' ? `/nearby/review/${job.id}?s=${encodeURIComponent(job.get('shopUid'))}` : '/account#devices';
      const payload = JSON.stringify({ title: alert.title.slice(0, 80), body: alert.body.slice(0, 140), url, tag: `job-${job.id}-${kind}` });
      customers += await sendTo(deps, customerUid, payload, keys);
    }
    const shopUid = job.get('shopUid') as string;
    shops.set(shopUid, (shops.get(shopUid) ?? 0) + 1);
    await job.ref.update({ [`reminded.${kind}`]: FieldValue.serverTimestamp() });
  }

  // One alert per shop per run, pointing to today's follow-up list.
  for (const [shopUid, count] of shops) {
    const payload = JSON.stringify({
      title: count === 1 ? '1 customer to follow up today' : `${count} customers to follow up today`,
      body: 'Open My customers to send each one a ready-written WhatsApp message.',
      url: '/business?tab=customers',
      tag: `followups-${Math.floor(now / DAY)}`,
    });
    await sendTo(deps, shopUid, payload, keys);
  }
  return { status: 200, body: { ok: true, due: due.length, customers, shops: shops.size } };
}

/** Vercel Cron sends `Authorization: Bearer $CRON_SECRET` when that variable is set. */
export function cronAllowed(request: Request, secret: string | undefined): boolean {
  if (!secret) return true; // Safe to run by anyone: each reminder goes out once.
  return request.headers.get('authorization') === `Bearer ${secret}`;
}
