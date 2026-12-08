/**
 * Repeat customers: when a shop should get back in touch with a customer after a job or
 * sale, and what the WhatsApp message says. Pure functions, shared by the app, the daily
 * reminders job (server/reminders) and the tests. See docs/data-model.md 3.17.
 */

export type FollowUpKind = 'thanks' | 'warranty' | 'check';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Thank the customer (and ask for a review) from the next day, for a week. */
export const THANKS_AFTER = 20 * HOUR;
export const THANKS_UNTIL = 7 * DAY;
/** Remind about a warranty in its last week. */
export const WARRANTY_NOTICE = 7 * DAY;
/** A service check stays on the list for a month after it falls due. */
export const CHECK_WINDOW = 30 * DAY;

export type JobTimes = {
  createdAt: number | null;
  warrantyEndsAt: number | null;
  checkAt: number | null;
  followedUp: readonly string[];
  remindersOff?: boolean;
};

/** The follow-ups due now for one job, in the order a shop should do them. */
export function dueFollowUps(job: JobTimes, now: number): FollowUpKind[] {
  if (job.remindersOff) return [];
  const due: FollowUpKind[] = [];
  const done = (k: FollowUpKind) => job.followedUp.includes(k);
  if (job.warrantyEndsAt != null && !done('warranty') && now >= job.warrantyEndsAt - WARRANTY_NOTICE && now <= job.warrantyEndsAt) due.push('warranty');
  if (job.checkAt != null && !done('check') && now >= job.checkAt && now <= job.checkAt + CHECK_WINDOW) due.push('check');
  if (job.createdAt != null && !done('thanks') && now >= job.createdAt + THANKS_AFTER && now <= job.createdAt + THANKS_UNTIL) due.push('thanks');
  return due;
}

export function warrantyEnd(start: number, days: number): number | null {
  return days > 0 ? start + days * DAY : null;
}

export function addMonths(start: number, months: number): number {
  const d = new Date(start);
  d.setMonth(d.getMonth() + months);
  return d.getTime();
}

export function shortDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi' });
}

export const FOLLOW_UP_LABEL: Record<FollowUpKind, string> = {
  thanks: 'Say thank you and ask for a review',
  warranty: 'Warranty ends soon',
  check: 'Time for a check',
};

export type MessageInput = {
  customerName: string;
  shopName: string;
  device: string;
  warrantyEndsAt?: number | null;
  checkNote?: string | null;
  reviewLink?: string | null;
};

const firstName = (name: string) => name.trim().split(/\s+/)[0] || '';

/** The ready-written WhatsApp message for a follow-up. Every one lets the customer say stop. */
export function followUpMessage(kind: FollowUpKind, m: MessageInput): string {
  const hello = `Hello${firstName(m.customerName) ? ` ${firstName(m.customerName)}` : ''}, this is ${m.shopName}.`;
  const stop = 'Reply STOP if you would rather not get these messages.';
  if (kind === 'thanks')
    return [
      `${hello} Thank you for choosing us for your ${m.device}.`,
      m.reviewLink ? `If you are happy with the work, a quick review helps us a lot: ${m.reviewLink}` : 'If anything is not right, just let us know.',
      stop,
    ].join(' ');
  if (kind === 'warranty')
    return [
      `${hello} The warranty on your ${m.device} ends${m.warrantyEndsAt ? ` on ${shortDate(m.warrantyEndsAt)}` : ' soon'}.`,
      'If anything is not working right, bring it in before then and we will check it for free.',
      stop,
    ].join(' ');
  return [
    `${hello} It is time for a check on your ${m.device}${m.checkNote ? ` (${m.checkNote})` : ''}.`,
    'Pass by any time this week and we will have a look.',
    stop,
  ].join(' ');
}

/** The phone alert TechMtaani sends a customer who has an account. */
export function customerAlert(kind: FollowUpKind, m: MessageInput): { title: string; body: string } {
  if (kind === 'thanks') return { title: `How did it go with ${m.shopName}?`, body: `Tell others about the work on your ${m.device}. It takes a minute.` };
  if (kind === 'warranty')
    return {
      title: `Your ${m.device} warranty ends${m.warrantyEndsAt ? ` on ${shortDate(m.warrantyEndsAt)}` : ' soon'}`,
      body: `If anything is not right, take it back to ${m.shopName} before then for a free check.`,
    };
  return { title: `Time for a check on your ${m.device}`, body: `${m.checkNote ? `${m.checkNote}. ` : ''}${m.shopName} can have a look.` };
}
