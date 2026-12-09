/** Admin People list against the Firestore emulator. */
import { beforeEach, expect, test } from 'vitest';
import { adminDb } from '../../server/firebaseAdmin.js';
import { handleAdminUsers, type AdminUsersDeps, type AuthUser } from '../../server/admin/users.js';
import type { AdminUserRow } from '../../shared/admin.js';

const db = adminDb();
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-techmall';

const authUser = (uid: string, extra: Partial<AuthUser> = {}): AuthUser => ({
  uid,
  emailVerified: true,
  disabled: false,
  providerData: [{ providerId: 'password' }],
  metadata: { creationTime: 'Mon, 30 Nov 2026 10:00:00 GMT', lastSignInTime: 'Tue, 01 Dec 2026 09:00:00 GMT' },
  ...extra,
});
const pages: AuthUser[][] = [
  [authUser('boss', { email: 'boss@example.com' }), authUser('amina', { email: 'amina@example.com', metadata: { creationTime: 'Tue, 01 Dec 2026 08:00:00 GMT' } })],
  [authUser('guest1', { providerData: [] }), authUser('pat', { email: 'pat@example.com', providerData: [{ providerId: 'google.com' }] }), authUser('new', { email: 'new@example.com' })],
];
const deps: AdminUsersDeps = {
  db,
  verify: async (t) => ({ uid: t }),
  listUsers: async (pageToken) => {
    const i = pageToken ? Number(pageToken) : 0;
    return { users: pages[i], pageToken: i + 1 < pages.length ? String(i + 1) : undefined };
  },
};
const req = (token?: string) => new Request('http://x/api/admin-users', { headers: token ? { authorization: `Bearer ${token}` } : {} });
const post = (token: string, invites: unknown) =>
  new Request('http://x/api/admin-users', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ invites }) });

beforeEach(async () => {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await db.doc('users/boss').set({ displayName: 'Boss', roles: ['user', 'admin'], status: 'active' });
  await db.doc('users/amina').set({ displayName: 'Amina', roles: ['user'], status: 'suspended' });
  await db.doc('users/pat').set({ displayName: 'Pat', roles: ['user', 'provider', 'seller'], status: 'active' });
  await db.doc('users/guest1').set({ roles: ['user'], status: 'active' });
  await db.doc('providers/pat').set({ displayName: 'Pat Repairs' });
  await db.doc('sellers/pat').set({ displayName: 'Pat Repairs' });
});

test('an admin gets everyone with an account, newest first, and a count of guests', async () => {
  const res = await handleAdminUsers(req('boss'), deps);
  expect(res.status).toBe(200);
  const users = res.body.users as AdminUserRow[];
  expect(users.map((u) => u.uid)).toEqual(['amina', 'boss', 'pat', 'new']);
  expect(res.body.guests).toBe(1);
  const pat = users.find((u) => u.uid === 'pat')!;
  expect(pat).toMatchObject({ email: 'pat@example.com', name: 'Pat', signIn: ['google.com'], business: { repairs: true, sales: true, name: 'Pat Repairs' } });
  expect(users.find((u) => u.uid === 'amina')!.status).toBe('suspended');
  expect(users.find((u) => u.uid === 'new')).toMatchObject({ hasProfile: false, roles: ['user'] });
});

test('refuses non-admins, suspended admins and missing tokens', async () => {
  expect((await handleAdminUsers(req('pat'), deps)).status).toBe(403);
  expect((await handleAdminUsers(req(), deps)).status).toBe(401);
  await db.doc('users/boss').update({ status: 'suspended' });
  expect((await handleAdminUsers(req('boss'), deps)).status).toBe(403);
  expect((await handleAdminUsers(req('nobody'), deps)).status).toBe(403);
});

test('an admin saves the email invite list; people are marked by invite match and sign-up link', async () => {
  const saved = await handleAdminUsers(post('boss', 'INFO@example.com\nnot an email\nfixit@gmail.com'), deps);
  expect(saved.body).toEqual({ ok: true, invites: ['fixit@gmail.com', 'info@example.com'] });
  const log = await db.collection('auditLogs').where('action', '==', 'outreach.invites').get();
  expect(log.size).toBe(1);
  await db.doc('signupSources/new').set({ business: { ref: 'email' } });

  const res = await handleAdminUsers(req('boss'), deps);
  expect(res.body.invites).toEqual(['fixit@gmail.com', 'info@example.com']);
  const users = res.body.users as AdminUserRow[];
  // example.com is a company domain on the list, so every example.com owner matches.
  expect(users.find((u) => u.uid === 'pat')!.invited).toBe(true);
  expect(users.find((u) => u.uid === 'new')!.source).toEqual({ business: 'email', customer: null });
  expect(users.find((u) => u.uid === 'boss')!.source).toEqual({ business: null, customer: null });
});

test('only admins may change the invite list', async () => {
  expect((await handleAdminUsers(post('pat', 'a@b.co'), deps)).status).toBe(403);
  expect((await handleAdminUsers(post('boss', 42), deps)).status).toBe(400);
  expect((await db.doc('outreach/invites').get()).exists).toBe(false);
});
