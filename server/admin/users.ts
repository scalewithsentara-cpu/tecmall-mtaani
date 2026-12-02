import type { Firestore } from 'firebase-admin/firestore';
import type { AdminUserRow } from '../../shared/admin.js';

/**
 * The admin "People" list (GET /api/admin-users). Emails and sign-in details live in
 * Firebase Auth, which only the server can read, so the server joins them with the
 * users/{uid} profiles (roles, status) and notes who runs a business.
 * Only an active admin (roles read from users/{uid}, as the rules do) gets an answer.
 * Guests (anonymous sign-ins) are only counted: they have no name or email to show.
 */

type Token = { uid: string; firebase?: { sign_in_provider?: string } };
export type AuthUser = {
  uid: string;
  email?: string;
  displayName?: string;
  phoneNumber?: string;
  emailVerified: boolean;
  disabled: boolean;
  providerData: { providerId: string }[];
  metadata: { creationTime?: string; lastSignInTime?: string; lastRefreshTime?: string | null };
};
export type AdminUsersDeps = {
  db: Firestore;
  verify: (token: string) => Promise<Token>;
  listUsers: (pageToken?: string) => Promise<{ users: AuthUser[]; pageToken?: string }>;
};
type Result = { status: number; body: Record<string, unknown> };
const fail = (status: number, code: string): Result => ({ status, body: { ok: false, code } });

/** Hard stop so one request stays fast; far above pilot numbers. */
const MAX_AUTH_USERS = 10_000;

const iso = (s?: string | null) => (s ? new Date(s).toISOString() : null);

export async function handleAdminUsers(request: Request, deps: AdminUsersDeps): Promise<Result> {
  if (request.method !== 'GET') return fail(405, 'bad_request');
  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return fail(401, 'unauthenticated');
  let me: Token;
  try {
    me = await deps.verify(token);
  } catch {
    return fail(401, 'unauthenticated');
  }
  const mine = (await deps.db.doc(`users/${me.uid}`).get()).data();
  if (!mine || mine.status !== 'active' || !Array.isArray(mine.roles) || !mine.roles.includes('admin')) return fail(403, 'not_admin');

  const [profiles, providers, sellers] = await Promise.all([
    deps.db.collection('users').get(),
    deps.db.collection('providers').select('displayName').get(),
    deps.db.collection('sellers').select('displayName').get(),
  ]);
  const profileById = new Map(profiles.docs.map((d) => [d.id, d.data()]));
  const providerName = new Map(providers.docs.map((d) => [d.id, (d.get('displayName') as string) ?? null]));
  const sellerName = new Map(sellers.docs.map((d) => [d.id, (d.get('displayName') as string) ?? null]));

  const rows: AdminUserRow[] = [];
  let guests = 0;
  let pageToken: string | undefined;
  let seen = 0;
  do {
    const page = await deps.listUsers(pageToken);
    for (const u of page.users) {
      seen++;
      const signIn = u.providerData.map((p) => p.providerId);
      if (!signIn.length && !u.email && !u.phoneNumber) {
        guests++;
        continue;
      }
      const p = profileById.get(u.uid);
      rows.push({
        uid: u.uid,
        email: u.email ?? null,
        name: (p?.displayName as string | undefined) || u.displayName || null,
        phone: u.phoneNumber ?? null,
        signIn,
        emailVerified: u.emailVerified,
        disabled: u.disabled,
        createdAt: iso(u.metadata.creationTime),
        lastActiveAt: iso(u.metadata.lastRefreshTime || u.metadata.lastSignInTime),
        hasProfile: Boolean(p),
        roles: Array.isArray(p?.roles) ? (p.roles as string[]) : ['user'],
        status: p?.status === 'suspended' ? 'suspended' : 'active',
        business: {
          repairs: providerName.has(u.uid),
          sales: sellerName.has(u.uid),
          name: providerName.get(u.uid) ?? sellerName.get(u.uid) ?? null,
        },
      });
    }
    pageToken = page.pageToken;
  } while (pageToken && seen < MAX_AUTH_USERS);

  rows.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
  return { status: 200, body: { ok: true, users: rows, guests, truncated: Boolean(pageToken) } };
}
