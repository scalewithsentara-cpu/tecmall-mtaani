import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';
import { normalizePhone } from '../../../shared/contact';
import { addMonths, warrantyEnd, type FollowUpKind } from '../../../shared/followUps';

/**
 * Repeat customers (docs/data-model.md 3.17): a shop's own customer list, the jobs and
 * sales it records, public reviews, and shops a customer saved. Lists are queried on one
 * field and sorted on the device, so no composite index is needed.
 */

export type Customer = {
  id: string;
  shopUid: string;
  name: string;
  phone: string | null;
  customerUid: string | null;
  enquiryId: string | null;
  source: 'enquiry' | 'walk_in';
  consent: boolean;
  optedOut: boolean;
  visits: number;
  lastVisitAt?: Timestamp | null;
  lastDevice?: string;
  createdAt?: Timestamp | null;
};

export type Job = {
  id: string;
  shopUid: string;
  shopName: string;
  customerId: string;
  customerName: string;
  customerUid: string | null;
  enquiryId: string | null;
  kind: 'repair' | 'sale';
  device: string;
  work?: string;
  price: number | null;
  warrantyDays: number;
  warrantyEndsAt: Timestamp | null;
  checkAt: Timestamp | null;
  checkNote?: string;
  followedUp: FollowUpKind[];
  remindersOff: boolean;
  reviewKey: string;
  createdAt?: Timestamp | null;
};

export type Review = {
  id: string;
  shopUid: string;
  reviewerUid: string;
  reviewerName: string;
  rating: number;
  text?: string;
  hidden: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
};

export type SavedShop = { id: string; customerUid: string; shopUid: string; shopName: string; shopPath: string; createdAt?: Timestamp | null };

function requireDb() {
  if (!db) throw new Error('Firebase is not configured');
  return db;
}

const newest = <T extends { createdAt?: Timestamp | null }>(a: T, b: T) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now());

/** Live list of one collection where `field == value`, newest first. undefined while loading. */
function useList<T extends { createdAt?: Timestamp | null }>(col: string, field: string, value: string | undefined, extra?: [string, unknown]): T[] | undefined {
  const [state, setState] = useState<T[] | undefined>(undefined);
  const extraKey = extra ? `${extra[0]}=${String(extra[1])}` : '';
  useEffect(() => {
    if (!value || !db) return setState(value ? [] : undefined);
    setState(undefined);
    const constraints = [where(field, '==', value), ...(extra ? [where(extra[0], '==', extra[1])] : [])];
    return onSnapshot(
      query(collection(db, col), ...constraints),
      (snap) => setState(snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }) as unknown as T).sort(newest)),
      (err) => {
        console.error(col, err);
        setState([]);
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [col, field, value, extraKey]);
  return state;
}

export const useShopCustomers = (shopUid: string | undefined) => useList<Customer>('customers', 'shopUid', shopUid);
export const useShopJobs = (shopUid: string | undefined) => useList<Job>('jobs', 'shopUid', shopUid);
export const useMyJobs = (uid: string | undefined) => useList<Job>('jobs', 'customerUid', uid);
export const useShopReviews = (shopUid: string | undefined) => useList<Review>('reviews', 'shopUid', shopUid, ['hidden', false]);
export const useMySavedShops = (uid: string | undefined) => useList<SavedShop>('savedShops', 'customerUid', uid);
export const useSavedByCount = (shopUid: string | undefined) => useList<SavedShop>('savedShops', 'shopUid', shopUid)?.length;

/** The customer uids a shop already served, to mark returning customers in its inbox. */
export function useReturningSet(shopUid: string | undefined): Set<string> {
  const customers = useShopCustomers(shopUid);
  const jobs = useShopJobs(shopUid);
  const set = new Set<string>();
  for (const c of customers ?? []) if (c.customerUid) set.add(c.customerUid);
  for (const j of jobs ?? []) if (j.customerUid) set.add(j.customerUid);
  return set;
}

function randomKey(): string {
  const bytes = new Uint8Array(15);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 24);
}

export type JobInput = {
  shopUid: string;
  shopName: string;
  /** An existing customer of this shop, if recording another visit. */
  customerId?: string;
  customerName: string;
  phone: string;
  consent: boolean;
  /** Set when the job came from an enquiry: the customer's account and that enquiry. */
  customerUid?: string | null;
  enquiryId?: string | null;
  kind: 'repair' | 'sale';
  device: string;
  work: string;
  price: number | null;
  warrantyDays: number;
  checkMonths: number;
  checkNote: string;
};

/** Customer ids are stable per shop, so repeat visits land on the same record. */
export function customerIdFor(shopUid: string, input: { customerUid?: string | null; phone?: string | null }): string {
  if (input.customerUid) return `${shopUid}_u_${input.customerUid}`;
  const phone = input.phone ? normalizePhone(input.phone) : null;
  if (phone) return `${shopUid}_p_${phone.replace(/\D/g, '')}`;
  return `${shopUid}_w_${randomKey().slice(0, 12)}`;
}

/** Records a job or sale and adds (or updates) the customer in the shop's list, in one batch. */
export async function recordJob(input: JobInput): Promise<string> {
  const firestore = requireDb();
  const phone = input.phone.trim() ? normalizePhone(input.phone) : null;
  if (input.phone.trim() && !phone) throw new Error('That phone number does not look right.');
  if (phone && !input.consent) throw new Error('Tick the box to confirm the customer agreed to reminders, or leave the number out.');
  const customerUid = input.customerUid ?? null;
  const enquiryId = customerUid ? (input.enquiryId ?? null) : (input.enquiryId ?? null);
  const customerId = input.customerId ?? customerIdFor(input.shopUid, { customerUid, phone });
  const customerRef = doc(firestore, 'customers', customerId);
  const existing = await getDoc(customerRef).catch(() => null);
  const prev = existing?.exists() ? (existing.data() as Omit<Customer, 'id'>) : null;
  const name = input.customerName.trim().slice(0, 80);
  const device = input.device.trim().slice(0, 80);

  const batch = writeBatch(firestore);
  const customer = {
    shopUid: input.shopUid,
    name,
    // Keep a number the shop already had if this visit left it out.
    phone: phone ?? prev?.phone ?? null,
    customerUid: customerUid ?? prev?.customerUid ?? null,
    enquiryId: customerUid ? enquiryId : (prev?.enquiryId ?? null),
    source: prev?.source ?? (customerUid ? 'enquiry' : 'walk_in'),
    consent: phone ? true : (prev?.consent ?? false),
    optedOut: prev?.optedOut ?? false,
    visits: prev ? increment(1) : 1,
    lastVisitAt: serverTimestamp(),
    lastDevice: device,
    updatedAt: serverTimestamp(),
  };
  if (prev) batch.update(customerRef, customer);
  else batch.set(customerRef, { ...customer, createdAt: serverTimestamp() });

  const now = Date.now();
  const ends = warrantyEnd(now, input.warrantyDays);
  const jobRef = doc(collection(firestore, 'jobs'));
  batch.set(jobRef, {
    shopUid: input.shopUid,
    shopName: input.shopName.slice(0, 80),
    customerId,
    customerName: name,
    customerUid: customer.customerUid,
    enquiryId: customer.customerUid ? customer.enquiryId : (input.enquiryId ?? null),
    kind: input.kind,
    device,
    work: input.work.trim().slice(0, 500),
    price: input.price,
    warrantyDays: input.warrantyDays,
    warrantyEndsAt: ends ? Timestamp.fromMillis(ends) : null,
    checkAt: input.checkMonths > 0 ? Timestamp.fromMillis(addMonths(now, input.checkMonths)) : null,
    checkNote: input.checkNote.trim().slice(0, 120),
    followedUp: [],
    remindersOff: false,
    reviewKey: randomKey(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
  return jobRef.id;
}

export async function markFollowedUp(job: Job, kind: FollowUpKind) {
  if (job.followedUp.includes(kind)) return;
  await updateDoc(doc(requireDb(), 'jobs', job.id), { followedUp: [...job.followedUp, kind], updatedAt: serverTimestamp() });
}

export async function setCustomerOptedOut(c: Customer, optedOut: boolean) {
  await updateDoc(doc(requireDb(), 'customers', c.id), { optedOut, updatedAt: serverTimestamp() });
}

export async function deleteJob(id: string) {
  await deleteDoc(doc(requireDb(), 'jobs', id));
}

/** The customer turns reminders for their device on or off. */
export async function setRemindersOff(job: Job, off: boolean) {
  await updateDoc(doc(requireDb(), 'jobs', job.id), { remindersOff: off, updatedAt: serverTimestamp() });
}

/** The link a shop sends so a walk-in customer can leave a review without an account. */
export function reviewLink(job: Pick<Job, 'id' | 'shopUid' | 'reviewKey'>, origin = typeof window !== 'undefined' ? window.location.origin : 'https://techmtaani.online') {
  return `${origin}/nearby/review/${job.id}?s=${encodeURIComponent(job.shopUid)}&k=${encodeURIComponent(job.reviewKey)}`;
}

export type ReviewVia = { type: 'job' | 'enquiry'; id: string; key?: string };

export function useMyReview(shopUid: string | undefined, uid: string | undefined): Review | null | undefined {
  const [state, setState] = useState<Review | null | undefined>(undefined);
  useEffect(() => {
    if (!shopUid || !uid || !db) return setState(null);
    return onSnapshot(
      doc(db, 'reviews', `${shopUid}_${uid}`),
      (snap) => setState(snap.exists() ? ({ id: snap.id, ...snap.data({ serverTimestamps: 'estimate' }) } as Review) : null),
      () => setState(null),
    );
  }, [shopUid, uid]);
  return state;
}

/** Writes (or updates) the signed-in person's one review of a shop. */
export async function saveReview(shopUid: string, via: ReviewVia, input: { name: string; rating: number; text: string }) {
  const firestore = requireDb();
  const uid = auth?.currentUser?.uid;
  if (!uid) throw new Error('Not signed in');
  const ref = doc(firestore, 'reviews', `${shopUid}_${uid}`);
  const body = {
    shopUid,
    reviewerUid: uid,
    reviewerName: input.name.trim().split(/\s+/)[0].slice(0, 60) || 'Customer',
    rating: input.rating,
    text: input.text.trim().slice(0, 500),
    via: via.key ? via : { type: via.type, id: via.id },
    updatedAt: serverTimestamp(),
  };
  const current = await getDoc(ref).catch(() => null);
  if (current?.exists()) await updateDoc(ref, body);
  else await setDoc(ref, { ...body, hidden: false, createdAt: serverTimestamp() });
}

/** Admins hide an abusive review (or bring it back), with an audit log in the same batch. */
export async function setReviewHidden(review: Review, hidden: boolean, reason: string) {
  const firestore = requireDb();
  const actor = auth?.currentUser?.uid;
  if (!actor) throw new Error('Not signed in');
  const batch = writeBatch(firestore);
  const log = doc(collection(firestore, 'auditLogs'));
  const path = `reviews/${review.id}`;
  batch.set(log, { actorUid: actor, action: hidden ? 'review.hide' : 'review.restore', targetPath: path, changes: { hidden }, ...(reason ? { reason } : {}), createdAt: serverTimestamp() });
  batch.update(doc(firestore, 'reviews', review.id), { hidden, lastAuditLogId: log.id, updatedAt: serverTimestamp() });
  await batch.commit();
}

export function useIsSaved(shopUid: string | undefined, uid: string | undefined): boolean | undefined {
  const [state, setState] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    if (!shopUid || !uid || !db) return setState(false);
    return onSnapshot(
      doc(db, 'savedShops', `${uid}_${shopUid}`),
      (snap) => setState(snap.exists()),
      () => setState(false),
    );
  }, [shopUid, uid]);
  return state;
}

export async function setShopSaved(uid: string, shop: { uid: string; name: string; path: string }, saved: boolean) {
  const ref = doc(requireDb(), 'savedShops', `${uid}_${shop.uid}`);
  if (!saved) return deleteDoc(ref);
  await setDoc(ref, { customerUid: uid, shopUid: shop.uid, shopName: shop.name.slice(0, 80), shopPath: shop.path, createdAt: serverTimestamp() });
}

export function averageRating(reviews: Review[] | undefined): { avg: number; count: number } {
  const list = reviews ?? [];
  if (!list.length) return { avg: 0, count: 0 };
  return { avg: list.reduce((s, r) => s + r.rating, 0) / list.length, count: list.length };
}
