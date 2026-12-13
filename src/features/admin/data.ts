import { useCallback, useEffect, useState } from 'react';
import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, writeBatch, type Timestamp, type WriteBatch } from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';
import type { AdminUserRow } from '../../../shared/admin';
import { BNAK, fromBnakLink, isBnakMember } from '../../../shared/partners';

/**
 * Data for the admin area. Every admin change goes in one batch with an auditLogs entry
 * per document it touches, which the Firestore rules require (docs/data-model.md section 6).
 */

export type { AdminUserRow };
export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';
export type ModerationStatus = 'ok' | 'suspended' | 'removed';

export type AdminBusiness = {
  id: string;
  name: string;
  repairs: boolean;
  sales: boolean;
  area: string;
  city: string;
  phone: string;
  whatsapp: string;
  published: boolean;
  verification: VerificationStatus;
  requestedAt: Date | null;
  reviewNote: string;
  moderation: ModerationStatus;
  sample: boolean;
  /** Marked by an admin as a BNAK member: shows the "BNAK Member" tag on its pages. */
  bnak: boolean;
  createdAt: Date | null;
};

/** TechMtaani's own store (sellers/techmall) is not a business to review. */
export const OWN_STORE_ID = 'techmall';

function requireDb() {
  if (!db) throw new Error('Firebase is not configured');
  return db;
}

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const toDate = (t: Timestamp | undefined | null) => (t && typeof t.toDate === 'function' ? t.toDate() : null);

function merge(id: string, provider: Raw | undefined, seller: Raw | undefined): AdminBusiness {
  const d = (provider ?? seller)!;
  const mods = [provider?.moderation?.status, seller?.moderation?.status].filter(Boolean) as ModerationStatus[];
  return {
    id,
    name: d.displayName ?? '(no name)',
    repairs: Boolean(provider),
    sales: Boolean(seller),
    area: d.location?.area ?? '',
    city: d.location?.city ?? '',
    phone: d.contact?.phone ?? '',
    whatsapp: d.contact?.whatsapp ?? '',
    published: Boolean(provider?.published || seller?.published),
    verification: (d.verification?.status as VerificationStatus) ?? 'unverified',
    requestedAt: toDate(d.verification?.requestedAt),
    reviewNote: d.verification?.note ?? '',
    moderation: mods.find((m) => m !== 'ok') ?? 'ok',
    sample: Boolean(d.seed) || id.startsWith('seed-'),
    bnak: isBnakMember(provider) || isBnakMember(seller),
    createdAt: toDate(d.createdAt),
  };
}

/** Every repair shop and seller, live. Admins may read them all (rules). */
export function useAllBusinesses(): AdminBusiness[] | undefined | 'error' {
  const [state, setState] = useState<{ providers?: Map<string, Raw>; sellers?: Map<string, Raw>; error?: boolean }>({});
  useEffect(() => {
    if (!db) return setState({ error: true });
    const watch = (col: 'providers' | 'sellers') =>
      onSnapshot(
        collection(db!, col),
        (snap) => setState((s) => ({ ...s, [col]: new Map(snap.docs.map((d) => [d.id, d.data()])) })),
        (err) => {
          console.error(`admin ${col}`, err);
          setState((s) => ({ ...s, error: true }));
        },
      );
    const a = watch('providers');
    const b = watch('sellers');
    return () => {
      a();
      b();
    };
  }, []);
  if (state.error) return 'error';
  if (!state.providers || !state.sellers) return undefined;
  const ids = new Set([...state.providers.keys(), ...state.sellers.keys()]);
  ids.delete(OWN_STORE_ID);
  return [...ids].map((id) => merge(id, state.providers!.get(id), state.sellers!.get(id)));
}

function audit(batch: WriteBatch, actorUid: string, action: string, targetPath: string, changes: Record<string, unknown>, reason?: string) {
  const ref = doc(collection(requireDb(), 'auditLogs'));
  batch.set(ref, {
    actorUid,
    action,
    targetPath,
    changes,
    ...(reason ? { reason } : {}),
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

function myUid() {
  const uid = auth?.currentUser?.uid;
  if (!uid) throw new Error('Not signed in');
  return uid;
}

/** The provider and seller documents a business has, so both stay in step. */
function businessPaths(b: Pick<AdminBusiness, 'id' | 'repairs' | 'sales'>) {
  return [...(b.repairs ? [`providers/${b.id}`] : []), ...(b.sales ? [`sellers/${b.id}`] : [])];
}

export async function setVerification(b: AdminBusiness, status: VerificationStatus, note?: string) {
  const firestore = requireDb();
  const actor = myUid();
  const batch = writeBatch(firestore);
  const verification =
    status === 'unverified'
      ? { status }
      : { status, reviewedBy: actor, reviewedAt: serverTimestamp(), ...(note ? { note } : {}) };
  const action = { verified: 'business.verify', rejected: 'business.reject', unverified: 'business.unverify', pending: 'business.pending' }[status];
  for (const path of businessPaths(b)) {
    const logId = audit(batch, actor, action, path, { verification: status }, note);
    batch.update(doc(firestore, path), { verification, lastAuditLogId: logId, updatedAt: serverTimestamp() });
  }
  await batch.commit();
}

/** Hides a business from customers (moderation), or restores it. The owner cannot undo this. */
export async function setBusinessHidden(b: AdminBusiness, hidden: boolean, reason?: string) {
  const firestore = requireDb();
  const actor = myUid();
  const batch = writeBatch(firestore);
  const moderation = hidden ? { status: 'suspended', by: actor, at: serverTimestamp(), ...(reason ? { reason } : {}) } : { status: 'ok' };
  for (const path of businessPaths(b)) {
    const logId = audit(batch, actor, hidden ? 'business.suspend' : 'business.restore', path, { moderation: moderation.status }, reason);
    batch.update(doc(firestore, path), { moderation, lastAuditLogId: logId, updatedAt: serverTimestamp() });
  }
  await batch.commit();
}

/** Adds or removes the "BNAK Member" tag on every page of the business. */
export async function setBnakMember(b: AdminBusiness, member: boolean) {
  const firestore = requireDb();
  const actor = myUid();
  const batch = writeBatch(firestore);
  const partners = member ? [BNAK.id] : [];
  for (const path of businessPaths(b)) {
    const logId = audit(batch, actor, member ? 'business.partner.add' : 'business.partner.remove', path, { partners });
    batch.update(doc(firestore, path), { partners, lastAuditLogId: logId, updatedAt: serverTimestamp() });
  }
  await batch.commit();
}

export async function updateUser(u: AdminUserRow, change: { roles?: string[]; status?: 'active' | 'suspended' }, action: string, reason?: string) {
  const firestore = requireDb();
  const actor = myUid();
  const batch = writeBatch(firestore);
  const path = `users/${u.uid}`;
  const logId = audit(batch, actor, action, path, change, reason);
  batch.update(doc(firestore, path), { ...change, lastAuditLogId: logId, updatedAt: serverTimestamp() });
  await batch.commit();
}

export type AdminUsersState =
  | { state: 'loading' }
  | { state: 'error'; code: string }
  | { state: 'ready'; users: AdminUserRow[]; guests: number; truncated: boolean; invites: string[] };

/** Everyone with an account, from the server (emails live in Firebase Auth). */
export function useAdminUsers(): AdminUsersState & { reload: () => void } {
  const [result, setResult] = useState<AdminUsersState>({ state: 'loading' });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const me = auth?.currentUser;
        if (!me) throw new Error('unauthenticated');
        const res = await fetch('/api/admin-users', { headers: { authorization: `Bearer ${await me.getIdToken()}` } });
        const body = (await res.json().catch(() => ({}))) as { ok?: boolean; code?: string; users?: AdminUserRow[]; guests?: number; truncated?: boolean; invites?: string[] };
        if (cancelled) return;
        if (!res.ok || !body.ok) setResult({ state: 'error', code: body.code ?? String(res.status) });
        else setResult({ state: 'ready', users: body.users ?? [], guests: body.guests ?? 0, truncated: Boolean(body.truncated), invites: body.invites ?? [] });
      } catch {
        if (!cancelled) setResult({ state: 'error', code: 'network' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...result, reload };
}

/**
 * Replaces the email outreach invite list (server only: outreach/invites). Takes any
 * pasted text and keeps the email addresses in it. Returns the saved list.
 */
export async function saveInvites(text: string): Promise<string[]> {
  const me = auth?.currentUser;
  if (!me) throw new Error('Not signed in');
  const res = await fetch('/api/admin-users', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${await me.getIdToken()}` },
    body: JSON.stringify({ invites: text }),
  });
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean; invites?: string[] };
  if (!res.ok || !body.ok) throw new Error(`save invites ${res.status}`);
  return body.invites ?? [];
}

/** Came from the shop email outreach: signed up through a ?ref=email link, or their email is on the invite list. */
export function fromEmailInvite(u: AdminUserRow | undefined): boolean {
  return Boolean(u && (u.source?.business?.startsWith('email') || u.invited));
}

/** Came from the WhatsApp outreach: signed up through a ?ref=whatsapp link. */
export function fromWhatsAppInvite(u: AdminUserRow | undefined): boolean {
  return Boolean(u?.source?.business?.startsWith('whatsapp'));
}

/** Signed up through the BNAK link (?ref=bnak). */
export function fromBnakInvite(u: AdminUserRow | undefined): boolean {
  return fromBnakLink(u?.source);
}

/** Applies a role/status change to the loaded list without refetching. */
export function patchUser(list: AdminUserRow[], uid: string, change: Partial<AdminUserRow>) {
  return list.map((u) => (u.uid === uid ? { ...u, ...change } : u));
}

export type AuditEntry = { id: string; actorUid: string; action: string; targetPath: string; reason?: string; createdAt: Date | null };

export function useRecentAudit(count = 40): AuditEntry[] | undefined {
  const [list, setList] = useState<AuditEntry[]>();
  useEffect(() => {
    if (!db) return setList([]);
    return onSnapshot(
      query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(count)),
      (snap) => setList(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditEntry, 'id' | 'createdAt'>), createdAt: toDate(d.get('createdAt')) }))),
      (err) => {
        console.error('audit', err);
        setList([]);
      },
    );
  }, [count]);
  return list;
}
