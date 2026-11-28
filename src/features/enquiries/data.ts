import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../../lib/firebase';
import { notifyEnquiry } from '../../lib/push';

/**
 * Enquiries between customers and repair shops (docs/data-model.md 3.8). The first
 * message lives on the enquiry; replies go in enquiries/{id}/messages. Rules check
 * that the enquiry reaches the shop's real owner and that only the two sides read it.
 */

export type ContactPreference = 'in_app' | 'phone' | 'whatsapp';
export type EnquiryStatus = 'open' | 'responded' | 'closed';
export type EnquiryOutcome = { connected?: boolean; resolved?: boolean; rating?: number | null };

export type Enquiry = {
  id: string;
  fromUid: string;
  fromName: string;
  recipientUid: string;
  target: { type: 'provider'; id: string };
  subject: string;
  message: string;
  contactPreference: ContactPreference;
  contactValue?: string | null;
  diagnosticSessionId?: string | null;
  status: EnquiryStatus;
  outcome?: EnquiryOutcome;
  createdAt?: Timestamp | null;
  lastMessageAt?: Timestamp | null;
};

export type Message = { id: string; senderUid: string; body: string; createdAt?: Timestamp | null };

function requireDb() {
  if (!db) throw new Error('Firebase is not configured');
  return db;
}

export type NewEnquiry = {
  providerId: string;
  name: string;
  subject: string;
  message: string;
  contactPreference: ContactPreference;
  contactValue: string | null;
  diagnosticSessionId: string | null;
};

/** Sends an enquiry. If it came from a diagnosis, the diagnosis remembers which shop it led to. */
export async function createEnquiry(user: User, e: NewEnquiry): Promise<string> {
  const firestore = requireDb();
  const ref = doc(collection(firestore, 'enquiries'));
  const batch = writeBatch(firestore);
  batch.set(ref, {
    fromUid: user.uid,
    fromName: e.name.trim().slice(0, 80),
    recipientUid: e.providerId,
    businessId: null,
    target: { type: 'provider', id: e.providerId },
    subject: e.subject.slice(0, 140),
    message: e.message.trim(),
    contactPreference: e.contactPreference,
    contactValue: e.contactValue,
    diagnosticSessionId: e.diagnosticSessionId,
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastMessageAt: serverTimestamp(),
  });
  await batch.commit();
  notifyEnquiry(ref.id);

  if (e.diagnosticSessionId) {
    // Successful Assistance Outcomes (data-model.md section 5): link the diagnosis to the
    // shop and enquiry, unless the person already said how it ended.
    try {
      const sessionRef = doc(firestore, 'diagnosticSessions', e.diagnosticSessionId);
      const session = await getDoc(sessionRef);
      const status = session.get('outcome.status');
      if (session.exists() && (!status || status === 'pending')) {
        await updateDoc(sessionRef, {
          outcome: { status: 'pending', providerId: e.providerId, enquiryId: ref.id, reportedAt: serverTimestamp() },
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.warn('Could not link the diagnosis to the enquiry', err);
    }
  }
  return ref.id;
}

function toEnquiry(id: string, data: Record<string, unknown>): Enquiry {
  return { id, ...data } as Enquiry;
}

const byLatest = (a: Enquiry, b: Enquiry) => (b.lastMessageAt?.toMillis() ?? Date.now()) - (a.lastMessageAt?.toMillis() ?? Date.now());

/**
 * Enquiries the person received (as a shop) or sent (as a customer). Sorted on the
 * device so no composite index is needed. undefined while loading.
 */
export function useEnquiries(uid: string | undefined, side: 'received' | 'sent'): Enquiry[] | undefined {
  const [state, setState] = useState<Enquiry[] | undefined>(undefined);
  useEffect(() => {
    if (!uid || !db) return setState([]);
    setState(undefined);
    const field = side === 'received' ? 'recipientUid' : 'fromUid';
    return onSnapshot(
      query(collection(db, 'enquiries'), where(field, '==', uid)),
      (snap) => setState(snap.docs.map((d) => toEnquiry(d.id, d.data({ serverTimestamps: 'estimate' }))).sort(byLatest)),
      (err) => {
        console.error('enquiries', err);
        setState([]);
      },
    );
  }, [uid, side]);
  return state;
}

export function useEnquiry(id: string | undefined): Enquiry | null | undefined {
  const [state, setState] = useState<Enquiry | null | undefined>(undefined);
  useEffect(() => {
    if (!id || !db) return setState(null);
    return onSnapshot(
      doc(db, 'enquiries', id),
      (snap) => setState(snap.exists() ? toEnquiry(snap.id, snap.data({ serverTimestamps: 'estimate' })) : null),
      (err) => {
        console.error('enquiry', err);
        setState(null);
      },
    );
  }, [id]);
  return state;
}

export function useMessages(enquiryId: string | undefined): Message[] {
  const [state, setState] = useState<Message[]>([]);
  useEffect(() => {
    if (!enquiryId || !db) return;
    return onSnapshot(
      query(collection(db, 'enquiries', enquiryId, 'messages'), orderBy('createdAt', 'asc')),
      (snap) => setState(snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }) as Message)),
      (err) => console.error('messages', err),
    );
  }, [enquiryId]);
  return state;
}

/** A reply from either side. A shop's reply marks the enquiry "responded". */
export async function sendMessage(enquiry: Enquiry, uid: string, body: string) {
  const firestore = requireDb();
  const batch = writeBatch(firestore);
  batch.set(doc(collection(firestore, 'enquiries', enquiry.id, 'messages')), {
    senderUid: uid,
    body: body.trim(),
    createdAt: serverTimestamp(),
  });
  const fromShop = uid !== enquiry.fromUid;
  batch.update(doc(firestore, 'enquiries', enquiry.id), {
    status: fromShop ? 'responded' : enquiry.status === 'closed' ? 'open' : enquiry.status,
    lastMessageAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
  notifyEnquiry(enquiry.id);
}

export async function setEnquiryStatus(id: string, status: EnquiryStatus) {
  await updateDoc(doc(requireDb(), 'enquiries', id), { status, updatedAt: serverTimestamp() });
}

/** The customer's answer to "did this shop help?" (data-model.md section 5). */
export async function saveEnquiryOutcome(e: Enquiry, outcome: EnquiryOutcome) {
  const firestore = requireDb();
  const clean: EnquiryOutcome = {};
  if (outcome.connected != null) clean.connected = outcome.connected;
  if (outcome.resolved != null) clean.resolved = outcome.resolved;
  if (outcome.rating != null) clean.rating = outcome.rating;
  await updateDoc(doc(firestore, 'enquiries', e.id), {
    outcome: { ...clean, reportedAt: serverTimestamp() },
    updatedAt: serverTimestamp(),
  });
  // A diagnosis that led here counts once: fixed by this shop means the diagnosis ended
  // "resolved with a professional". The diagnosis may have been deleted, so this is best effort.
  if (clean.resolved && e.diagnosticSessionId) {
    await updateDoc(doc(firestore, 'diagnosticSessions', e.diagnosticSessionId), {
      outcome: { status: 'resolved_with_provider', providerId: e.target.id, enquiryId: e.id, reportedAt: serverTimestamp() },
      updatedAt: serverTimestamp(),
    }).catch((err) => console.warn('Could not update the diagnosis outcome', err));
  }
}

/** Public shop names, cached for the customer's list of sent enquiries. */
const names = new Map<string, Promise<string>>();
export function useShopName(providerId: string): string {
  const [name, setName] = useState('');
  useEffect(() => {
    if (!db || !providerId) return;
    const firestore = db;
    if (!names.has(providerId)) {
      names.set(
        providerId,
        getDoc(doc(firestore, 'providers', providerId))
          .then((s) => (s.get('displayName') as string) || 'Repair shop')
          .catch(() => 'Repair shop'),
      );
    }
    let live = true;
    names.get(providerId)!.then((n) => live && setName(n));
    return () => {
      live = false;
    };
  }, [providerId]);
  return name;
}
