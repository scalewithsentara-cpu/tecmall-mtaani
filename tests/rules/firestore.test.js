import { test, before, after, beforeEach, describe } from 'node:test';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, where, orderBy, getDocs, writeBatch,
} from 'firebase/firestore';
import { createEnv, seed, now, user, location, baseUsers } from './setup.js';

let env;
const db = (uid, token) => (uid ? env.authenticatedContext(uid, token) : env.unauthenticatedContext()).firestore();

before(async () => { env = await createEnv(); });
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await seed(env, baseUsers);
});

const providerProfile = (uid, extra = {}) => ({
  ownerUid: uid, displayName: 'Pat Repairs', headline: 'Phone screens', bio: 'Fast fixes',
  serviceCategoryIds: ['phone-repair'], published: true, location: location(),
  verification: { status: 'unverified' }, moderation: { status: 'ok' },
  createdAt: now(), updatedAt: now(), ...extra,
});

const seededProvider = (uid, extra = {}) => ({
  ...providerProfile(uid), createdAt: new Date(), updatedAt: new Date(), ...extra,
});

// ------------------------------------------------------------------ users
describe('users', () => {
  test('new user can create own doc with self-service roles', async () => {
    await assertSucceeds(setDoc(doc(db('newbie'), 'users/newbie'), {
      displayName: 'New', roles: ['user', 'provider'], status: 'active', createdAt: now(), updatedAt: now(),
    }));
  });

  test('cannot self-assign admin at sign-up', async () => {
    await assertFails(setDoc(doc(db('newbie'), 'users/newbie'), {
      roles: ['user', 'admin'], status: 'active', createdAt: now(), updatedAt: now(),
    }));
  });

  test('anonymous user can only be a general user', async () => {
    const anon = db('anon1', { firebase: { sign_in_provider: 'anonymous' } });
    await assertSucceeds(setDoc(doc(anon, 'users/anon1'), {
      roles: ['user'], status: 'active', createdAt: now(), updatedAt: now(),
    }));
    await assertFails(updateDoc(doc(anon, 'users/anon1'), { roles: ['user', 'seller'], updatedAt: now() }));
  });

  test('user cannot create doc for someone else', async () => {
    await assertFails(setDoc(doc(db('alice'), 'users/mo2'), {
      roles: ['user'], status: 'active', createdAt: now(), updatedAt: now(),
    }));
  });

  test('user can add a non-admin role but not admin, and cannot change status', async () => {
    await assertSucceeds(updateDoc(doc(db('alice'), 'users/alice'), { roles: ['user', 'seller'], updatedAt: now() }));
    await assertFails(updateDoc(doc(db('alice'), 'users/alice'), { roles: ['user', 'admin'], updatedAt: now() }));
    await assertFails(updateDoc(doc(db('alice'), 'users/alice'), { status: 'suspended', updatedAt: now() }));
    await assertFails(updateDoc(doc(db('sus'), 'users/sus'), { displayName: 'x', updatedAt: now() }));
    await assertFails(updateDoc(doc(db('sus'), 'users/sus'), { status: 'active', updatedAt: now() }));
  });

  test('user docs are private to owner and admins', async () => {
    await assertSucceeds(getDoc(doc(db('alice'), 'users/alice')));
    await assertFails(getDoc(doc(db('mo'), 'users/alice')));
    await assertFails(getDoc(doc(db(null), 'users/alice')));
    await assertSucceeds(getDoc(doc(db('admin'), 'users/alice')));
  });

  test('admin role change requires an audit log in the same batch', async () => {
    const a = db('admin');
    await assertFails(updateDoc(doc(a, 'users/alice'), { roles: ['user', 'admin'], updatedAt: now() }));

    const b = writeBatch(a);
    b.set(doc(a, 'auditLogs/log1'), {
      actorUid: 'admin', action: 'user.roles.update', targetPath: 'users/alice',
      changes: { roles: ['user', 'admin'] }, createdAt: now(),
    });
    b.update(doc(a, 'users/alice'), { roles: ['user', 'admin'], lastAuditLogId: 'log1', updatedAt: now() });
    await assertSucceeds(b.commit());
  });

  test('audit log must name the right target', async () => {
    const a = db('admin');
    const b = writeBatch(a);
    b.set(doc(a, 'auditLogs/log2'), {
      actorUid: 'admin', action: 'user.suspend', targetPath: 'users/mo', createdAt: now(),
    });
    b.update(doc(a, 'users/alice'), { status: 'suspended', lastAuditLogId: 'log2', updatedAt: now() });
    await assertFails(b.commit());
  });

  test('audit logs are append-only and admin-only', async () => {
    await seed(env, { 'auditLogs/old': { actorUid: 'admin', action: 'x', targetPath: 'users/a', createdAt: new Date() } });
    await assertFails(updateDoc(doc(db('admin'), 'auditLogs/old'), { action: 'y' }));
    await assertFails(deleteDoc(doc(db('admin'), 'auditLogs/old')));
    await assertFails(getDoc(doc(db('alice'), 'auditLogs/old')));
    await assertFails(setDoc(doc(db('alice'), 'auditLogs/new'), {
      actorUid: 'alice', action: 'x', targetPath: 'users/alice', createdAt: now(),
    }));
  });
});

// -------------------------------------------------------------- providers
describe('providers', () => {
  test('provider creates own profile; general user cannot', async () => {
    await assertSucceeds(setDoc(doc(db('pat'), 'providers/pat'), providerProfile('pat')));
    await assertFails(setDoc(doc(db('alice'), 'providers/alice'), providerProfile('alice')));
  });

  test('cannot create profile already verified', async () => {
    await assertFails(setDoc(doc(db('pat'), 'providers/pat'),
      providerProfile('pat', { verification: { status: 'verified' } })));
  });

  test('suspended account cannot create a profile', async () => {
    await assertFails(setDoc(doc(db('sus'), 'providers/sus'), providerProfile('sus')));
  });

  test('public sees published profiles via a constrained query only', async () => {
    await seed(env, {
      'providers/pat': seededProvider('pat'),
      'providers/hidden': seededProvider('hidden', { published: false }),
    });
    const anon = db(null);
    await assertSucceeds(getDoc(doc(anon, 'providers/pat')));
    await assertFails(getDoc(doc(anon, 'providers/hidden')));
    await assertSucceeds(getDocs(query(collection(anon, 'providers'),
      where('published', '==', true), where('moderation.status', '==', 'ok'))));
    await assertFails(getDocs(collection(anon, 'providers')));
  });

  test('owner can request verification but not grant it', async () => {
    await seed(env, { 'providers/pat': seededProvider('pat') });
    const p = db('pat');
    await assertFails(updateDoc(doc(p, 'providers/pat'), { verification: { status: 'verified' }, updatedAt: now() }));
    await assertFails(updateDoc(doc(p, 'providers/pat'), { moderation: { status: 'ok', x: 1 }, updatedAt: now() }));
    await assertSucceeds(updateDoc(doc(p, 'providers/pat'), {
      verification: { status: 'pending', requestedAt: now() }, updatedAt: now(),
    }));
  });

  test('owner can edit content', async () => {
    await seed(env, { 'providers/pat': seededProvider('pat') });
    await assertSucceeds(updateDoc(doc(db('pat'), 'providers/pat'), { bio: 'New bio', updatedAt: now() }));
    await assertFails(updateDoc(doc(db('mo'), 'providers/pat'), { bio: 'Hacked', updatedAt: now() }));
  });

  test('admin verifies with audit; without audit fails', async () => {
    await seed(env, { 'providers/pat': seededProvider('pat', { verification: { status: 'pending' } }) });
    const a = db('admin');
    const verification = { status: 'verified', reviewedBy: 'admin', reviewedAt: new Date() };
    await assertFails(updateDoc(doc(a, 'providers/pat'), { verification, updatedAt: now() }));
    const b = writeBatch(a);
    b.set(doc(a, 'auditLogs/v1'), { actorUid: 'admin', action: 'provider.verify', targetPath: 'providers/pat', createdAt: now() });
    b.update(doc(a, 'providers/pat'), { verification, lastAuditLogId: 'v1', updatedAt: now() });
    await assertSucceeds(b.commit());
  });

  test('audit log id cannot be reused', async () => {
    await seed(env, {
      'providers/pat': seededProvider('pat'),
      'auditLogs/used': { actorUid: 'admin', action: 'x', targetPath: 'providers/pat', createdAt: new Date() },
    });
    await assertFails(updateDoc(doc(db('admin'), 'providers/pat'), {
      moderation: { status: 'suspended' }, lastAuditLogId: 'used', updatedAt: now(),
    }));
  });
});

// ------------------------------------------------- businesses and listings
describe('businesses and listings', () => {
  const biz = {
    ownerUid: 'bea', memberUids: ['bea'], name: 'Bea Electronics', published: true,
    verification: { status: 'unverified' }, moderation: { status: 'ok' },
  };
  const listing = (owner, extra = {}) => ({
    ownerUid: owner, ownerType: 'seller', title: 'Pixel 9', categoryId: 'phones',
    availability: 'in_stock', status: 'active', moderation: { status: 'ok' },
    createdAt: now(), updatedAt: now(), ...extra,
  });

  test('business account creates a business with itself as only member', async () => {
    await assertSucceeds(setDoc(doc(db('bea'), 'businesses/b1'), { ...biz, createdAt: now(), updatedAt: now() }));
    await assertFails(setDoc(doc(db('bea'), 'businesses/b2'),
      { ...biz, memberUids: ['bea', 'mo'], createdAt: now(), updatedAt: now() }));
    await assertFails(setDoc(doc(db('alice'), 'businesses/b3'),
      { ...biz, ownerUid: 'alice', memberUids: ['alice'], createdAt: now(), updatedAt: now() }));
  });

  test('only the owner changes membership', async () => {
    await seed(env, { 'businesses/b1': { ...biz, memberUids: ['bea', 'mo'], createdAt: new Date(), updatedAt: new Date() } });
    await assertFails(updateDoc(doc(db('mo'), 'businesses/b1'), { memberUids: ['bea', 'mo', 'alice'], updatedAt: now() }));
    await assertSucceeds(updateDoc(doc(db('mo'), 'businesses/b1'), { description: 'Updated', updatedAt: now() }));
    await assertSucceeds(updateDoc(doc(db('bea'), 'businesses/b1'), { memberUids: ['bea', 'mo', 'alice'], updatedAt: now() }));
  });

  test('seller creates a listing; general user cannot', async () => {
    await assertSucceeds(setDoc(doc(db('sam'), 'listings/l1'), listing('sam')));
    await assertFails(setDoc(doc(db('alice'), 'listings/l2'), listing('alice')));
  });

  test('business member creates a business listing; outsider cannot', async () => {
    await seed(env, { 'businesses/b1': { ...biz, createdAt: new Date(), updatedAt: new Date() } });
    await assertSucceeds(setDoc(doc(db('bea'), 'listings/l3'), listing('bea', { ownerType: 'business', businessId: 'b1' })));
    await assertFails(setDoc(doc(db('sam'), 'listings/l4'), listing('sam', { ownerType: 'business', businessId: 'b1' })));
  });

  test('seller cannot un-remove a listing an admin removed', async () => {
    await seed(env, { 'listings/l1': { ...listing('sam'), moderation: { status: 'removed' }, createdAt: new Date(), updatedAt: new Date() } });
    await assertFails(updateDoc(doc(db('sam'), 'listings/l1'), { moderation: { status: 'ok' }, updatedAt: now() }));
    await assertFails(getDoc(doc(db(null), 'listings/l1')));
    await assertSucceeds(getDoc(doc(db('sam'), 'listings/l1')));
  });
});

// -------------------------------------------------------------- diagnostics
describe('gadgets', () => {
  const gadget = (uid, extra = {}) => ({
    uid, categoryId: 'phone', brand: 'Apple', model: 'iPhone 12', name: null,
    checks: [{ at: 1, battery: 76, verdict: 'watch', sessionId: null }],
    nextCheckAt: new Date(), remindersOff: false, locale: 'en-KE', createdAt: now(), updatedAt: now(), ...extra,
  });
  const saved = (uid, extra) => ({ ...gadget(uid, extra), createdAt: new Date(), updatedAt: new Date() });

  test('owner (guests too) saves, reads, updates and deletes a gadget', async () => {
    await assertSucceeds(setDoc(doc(db('alice'), 'gadgets/g1'), gadget('alice')));
    await assertSucceeds(getDocs(query(collection(db('alice'), 'gadgets'), where('uid', '==', 'alice'))));
    await assertSucceeds(updateDoc(doc(db('alice'), 'gadgets/g1'), { checks: [], nextCheckAt: new Date(), updatedAt: now() }));
    await assertSucceeds(updateDoc(doc(db('alice'), 'gadgets/g1'), { remindersOff: true, updatedAt: now() }));
    await assertSucceeds(deleteDoc(doc(db('alice'), 'gadgets/g1')));
    const guest = db('anon9', { firebase: { sign_in_provider: 'anonymous' } });
    await assertSucceeds(setDoc(doc(guest, 'users/anon9'), { roles: ['user'], status: 'active', createdAt: now(), updatedAt: now() }));
    await assertSucceeds(setDoc(doc(guest, 'gadgets/g2'), gadget('anon9')));
  });

  test('nobody else can see or touch it, admins included', async () => {
    await seed(env, { 'gadgets/g1': saved('alice') });
    for (const who of ['mo', 'admin', null]) {
      await assertFails(getDoc(doc(db(who), 'gadgets/g1')));
      await assertFails(updateDoc(doc(db(who), 'gadgets/g1'), { remindersOff: true, updatedAt: now() }));
      await assertFails(deleteDoc(doc(db(who), 'gadgets/g1')));
    }
    await assertFails(getDocs(query(collection(db('mo'), 'gadgets'), where('uid', '==', 'alice'))));
    await assertFails(setDoc(doc(db('mo'), 'gadgets/g2'), gadget('alice')));
  });

  test('refuses bad shapes, a new owner and the server field', async () => {
    const a = db('alice');
    await assertFails(setDoc(doc(a, 'gadgets/b1'), gadget('alice', { checks: Array(25).fill({}) })));
    await assertFails(setDoc(doc(a, 'gadgets/b2'), gadget('alice', { brand: 'x'.repeat(61) })));
    await assertFails(setDoc(doc(a, 'gadgets/b3'), gadget('alice', { extra: 1 })));
    await assertFails(setDoc(doc(a, 'gadgets/b4'), gadget('alice', { remindedFor: new Date() })));
    await assertFails(setDoc(doc(db('sus'), 'gadgets/b5'), gadget('sus')));
    await seed(env, { 'gadgets/g1': saved('alice', { remindedFor: new Date(5) }) });
    await assertFails(updateDoc(doc(a, 'gadgets/g1'), { uid: 'mo', updatedAt: now() }));
    await assertFails(updateDoc(doc(a, 'gadgets/g1'), { remindedFor: new Date(), updatedAt: now() }));
    await assertSucceeds(updateDoc(doc(a, 'gadgets/g1'), { name: 'Work phone', updatedAt: now() }));
  });
});

describe('sharedAnswers', () => {
  test('anyone with the link reads one; nobody lists, writes or removes them', async () => {
    await seed(env, { 'sharedAnswers/abc': { locale: 'en-KE' } });
    await assertSucceeds(getDoc(doc(db(), 'sharedAnswers/abc')));
    await assertFails(getDocs(collection(db('alice'), 'sharedAnswers')));
    await assertFails(setDoc(doc(db('alice'), 'sharedAnswers/new'), { locale: 'en-KE' }));
    await assertFails(updateDoc(doc(db('alice'), 'sharedAnswers/abc'), { locale: 'sw-KE' }));
    await assertFails(deleteDoc(doc(db('alice'), 'sharedAnswers/abc')));
  });
});

describe('diagnosticSessions', () => {
  const session = (uid, extra = {}) => ({
    uid, device: { categoryId: 'phone', brand: 'Samsung', model: 'A54' },
    problem: 'Screen flickers after drop', attachmentPaths: [], status: 'submitted',
    createdAt: now(), updatedAt: now(), ...extra,
  });

  test('user submits a session; cannot inject an AI result', async () => {
    await assertSucceeds(setDoc(doc(db('alice'), 'diagnosticSessions/d1'), session('alice')));
    await assertFails(setDoc(doc(db('alice'), 'diagnosticSessions/d2'),
      session('alice', { status: 'completed', result: { causes: [] } })));
    await assertFails(setDoc(doc(db('alice'), 'diagnosticSessions/d3'), session('mo')));
  });

  test('a session may say what kind of question it is, from the known list only', async () => {
    await assertSucceeds(setDoc(doc(db('alice'), 'diagnosticSessions/d1'), session('alice', { intent: 'health' })));
    await assertFails(setDoc(doc(db('alice'), 'diagnosticSessions/d2'), session('alice', { intent: 'recipe' })));
    await assertFails(setDoc(doc(db('alice'), 'diagnosticSessions/d3'), session('alice', { intent: null })));
    await assertSucceeds(setDoc(doc(db('alice'), 'diagnosticSessions/d4'), session('alice', { gadgetId: 'g1', battery: 76 })));
    await assertFails(setDoc(doc(db('alice'), 'diagnosticSessions/d5'), session('alice', { battery: 140 })));
    await assertFails(setDoc(doc(db('alice'), 'diagnosticSessions/d6'), session('alice', { gadgetId: 'a/b' })));
  });

  test('the owner cannot set shareId themselves', async () => {
    await assertFails(setDoc(doc(db('alice'), 'diagnosticSessions/d1'), session('alice', { shareId: 'abc' })));
    await seed(env, { 'diagnosticSessions/d1': { ...session('alice'), createdAt: new Date(), updatedAt: new Date() } });
    await assertFails(updateDoc(doc(db('alice'), 'diagnosticSessions/d1'), { shareId: 'abc', updatedAt: now() }));
  });

  test('sessions are private', async () => {
    await seed(env, { 'diagnosticSessions/d1': { ...session('alice'), createdAt: new Date(), updatedAt: new Date() } });
    await assertSucceeds(getDoc(doc(db('alice'), 'diagnosticSessions/d1')));
    await assertFails(getDoc(doc(db('mo'), 'diagnosticSessions/d1')));
    await assertSucceeds(getDoc(doc(db('admin'), 'diagnosticSessions/d1')));
  });

  test('only an admin can list everyone\'s questions (Admin > Ask usage)', async () => {
    await seed(env, { 'diagnosticSessions/d1': { ...session('alice'), createdAt: new Date(), updatedAt: new Date() } });
    const recent = (who) => getDocs(query(collection(db(who), 'diagnosticSessions'), where('createdAt', '>=', new Date(Date.now() - 86400000)), orderBy('createdAt', 'desc')));
    await assertSucceeds(recent('admin'));
    await assertFails(recent('mo'));
  });

  test('owner reports outcome and feedback but cannot edit the result', async () => {
    await seed(env, { 'diagnosticSessions/d1': {
      ...session('alice'), status: 'completed', result: { causes: [] }, createdAt: new Date(), updatedAt: new Date(),
    } });
    const a = db('alice');
    await assertSucceeds(updateDoc(doc(a, 'diagnosticSessions/d1'), {
      outcome: { status: 'resolved_self', reportedAt: now() },
      feedback: { helpful: true, rating: 5, submittedAt: now() },
      updatedAt: now(),
    }));
    await assertFails(updateDoc(doc(a, 'diagnosticSessions/d1'), { result: { causes: ['fake'] }, updatedAt: now() }));
    await assertFails(updateDoc(doc(a, 'diagnosticSessions/d1'), {
      outcome: { status: 'made_up', reportedAt: now() }, updatedAt: now(),
    }));
  });

  test('a guest (anonymous account) submits exactly what the app sends, and lists only their own', async () => {
    const anon = { firebase: { sign_in_provider: 'anonymous' } };
    await seed(env, { 'users/guest': user(['user']) });
    const g = db('guest', anon);
    await assertSucceeds(setDoc(doc(g, 'diagnosticSessions/g1'), session('guest', {
      device: { categoryId: 'phone', brand: 'Tecno', model: null, description: null },
      attachmentPaths: ['diagnostics/guest/g1/1.jpg'], locale: 'sw-KE',
    })));
    await assertSucceeds(getDocs(query(collection(g, 'diagnosticSessions'), where('uid', '==', 'guest'))));
    await assertFails(getDocs(query(collection(g, 'diagnosticSessions'), where('uid', '==', 'alice'))));
  });

  test('owner cannot reset status to re-run or fake an analysis', async () => {
    await seed(env, { 'diagnosticSessions/d1': {
      ...session('alice'), status: 'failed', createdAt: new Date(), updatedAt: new Date(),
    } });
    await assertFails(updateDoc(doc(db('alice'), 'diagnosticSessions/d1'), { status: 'submitted', updatedAt: now() }));
  });

  test('rate limit counters are server only', async () => {
    await seed(env, { 'rateLimits/diagnose_alice_2026-11-28': { count: 3 } });
    await assertFails(getDoc(doc(db('alice'), 'rateLimits/diagnose_alice_2026-11-28')));
    await assertFails(setDoc(doc(db('alice'), 'rateLimits/diagnose_alice_2026-11-28'), { count: 0 }));
    await assertFails(getDoc(doc(db('admin'), 'rateLimits/diagnose_alice_2026-11-28')));
  });

  test('sign-up sources and the outreach invite list are server only', async () => {
    await seed(env, { 'signupSources/alice': { business: { ref: 'email' } }, 'outreach/invites': { emails: ['a@b.co'] } });
    await assertFails(getDoc(doc(db('alice'), 'signupSources/alice')));
    await assertFails(setDoc(doc(db('alice'), 'signupSources/alice'), { business: { ref: 'poster' } }));
    await assertFails(getDoc(doc(db('admin'), 'outreach/invites')));
    await assertFails(setDoc(doc(db('admin'), 'outreach/invites'), { emails: [] }));
  });
});

// --------------------------------------------------------------- enquiries
describe('enquiries', () => {
  const enquiry = (extra = {}) => ({
    fromUid: 'alice', fromName: 'Alice', recipientUid: 'pat', businessId: null,
    target: { type: 'provider', id: 'pat' }, subject: 'Cracked screen', message: 'Can you fix it today?',
    contactPreference: 'in_app', status: 'open', createdAt: now(), updatedAt: now(), lastMessageAt: now(),
    ...extra,
  });

  beforeEach(async () => {
    await seed(env, { 'providers/pat': seededProvider('pat') });
  });

  test('user sends enquiry to the real owner of the target', async () => {
    await assertSucceeds(setDoc(doc(db('alice'), 'enquiries/e1'), enquiry()));
    await assertFails(setDoc(doc(db('alice'), 'enquiries/e2'), enquiry({ recipientUid: 'mo' })));
    await assertFails(setDoc(doc(db('alice'), 'enquiries/e3'), enquiry({ fromUid: 'mo' })));
  });

  test('enquiry can link only your own diagnostic session', async () => {
    await seed(env, {
      'diagnosticSessions/mine': { uid: 'alice', status: 'completed' },
      'diagnosticSessions/theirs': { uid: 'mo', status: 'completed' },
    });
    await assertSucceeds(setDoc(doc(db('alice'), 'enquiries/e1'), enquiry({ diagnosticSessionId: 'mine' })));
    await assertFails(setDoc(doc(db('alice'), 'enquiries/e2'), enquiry({ diagnosticSessionId: 'theirs' })));
  });

  test('business enquiries reach business members', async () => {
    await seed(env, { 'businesses/b1': {
      ownerUid: 'bea', memberUids: ['bea', 'mo'], name: 'B', published: true,
      verification: { status: 'verified' }, moderation: { status: 'ok' },
    } });
    await assertSucceeds(setDoc(doc(db('alice'), 'enquiries/e1'),
      enquiry({ recipientUid: 'bea', businessId: 'b1', target: { type: 'business', id: 'b1' } })));
    await assertFails(setDoc(doc(db('alice'), 'enquiries/e2'),
      enquiry({ recipientUid: 'bea', businessId: null, target: { type: 'business', id: 'b1' } })));
    await assertSucceeds(getDoc(doc(db('mo'), 'enquiries/e1')));
    await assertSucceeds(getDocs(query(collection(db('mo'), 'enquiries'), where('businessId', '==', 'b1'))));
  });

  test('only participants and admins read; sender reports outcome', async () => {
    await setDoc(doc(db('alice'), 'enquiries/e1'), enquiry());
    await assertSucceeds(getDoc(doc(db('pat'), 'enquiries/e1')));
    await assertFails(getDoc(doc(db('mo'), 'enquiries/e1')));
    await assertSucceeds(getDoc(doc(db('admin'), 'enquiries/e1')));
    await assertSucceeds(updateDoc(doc(db('alice'), 'enquiries/e1'), {
      outcome: { connected: true, resolved: true, rating: 4, reportedAt: now() }, updatedAt: now(),
    }));
    await assertFails(updateDoc(doc(db('pat'), 'enquiries/e1'), {
      outcome: { connected: true, resolved: true, reportedAt: now() }, updatedAt: now(),
    }));
    await assertSucceeds(updateDoc(doc(db('pat'), 'enquiries/e1'), { status: 'responded', updatedAt: now() }));
  });

  test('messages: participants only, immutable', async () => {
    await setDoc(doc(db('alice'), 'enquiries/e1'), enquiry());
    const msg = (sender) => ({ senderUid: sender, body: 'Hello', createdAt: now() });
    await assertSucceeds(setDoc(doc(db('pat'), 'enquiries/e1/messages/m1'), msg('pat')));
    await assertFails(setDoc(doc(db('mo'), 'enquiries/e1/messages/m2'), msg('mo')));
    await assertFails(setDoc(doc(db('pat'), 'enquiries/e1/messages/m3'), msg('alice')));
    await assertFails(updateDoc(doc(db('pat'), 'enquiries/e1/messages/m1'), { body: 'edited' }));
  });

  test("TechMtaani's own products: customers enquire, admins answer for the store", async () => {
    await seed(env, {
      'listings/tm1': { ownerUid: 'techmall', businessId: null, title: 'Phone', published: true, createdAt: new Date(), updatedAt: new Date() },
      'listings/pat1': { ownerUid: 'pat', businessId: null, title: 'Phone', published: true, createdAt: new Date(), updatedAt: new Date() },
    });
    const toStore = (extra = {}) => enquiry({ recipientUid: 'techmall', target: { type: 'listing', id: 'tm1' }, ...extra });
    await assertSucceeds(setDoc(doc(db('alice'), 'enquiries/e1'), toStore()));
    // Only TechMtaani's own listings route to the store inbox.
    await assertFails(setDoc(doc(db('alice'), 'enquiries/e2'), toStore({ target: { type: 'listing', id: 'pat1' } })));

    // Admins list, read and reply; other people cannot.
    await assertSucceeds(getDocs(query(collection(db('admin'), 'enquiries'), where('recipientUid', '==', 'techmall'))));
    await assertFails(getDocs(query(collection(db('mo'), 'enquiries'), where('recipientUid', '==', 'techmall'))));
    const a = db('admin');
    const b = writeBatch(a);
    b.set(doc(a, 'enquiries/e1/messages/m1'), { senderUid: 'admin', body: 'Yes, in stock', createdAt: now() });
    b.update(doc(a, 'enquiries/e1'), { status: 'responded', lastMessageAt: now(), updatedAt: now() });
    await assertSucceeds(b.commit());
    await assertSucceeds(getDocs(collection(db('alice'), 'enquiries/e1/messages')));
    await assertFails(setDoc(doc(db('mo'), 'enquiries/e1/messages/m2'), { senderUid: 'mo', body: 'Hi', createdAt: now() }));
    await assertFails(updateDoc(doc(db('mo'), 'enquiries/e1'), { status: 'closed', updatedAt: now() }));

    // Admins still cannot write into a shop's own conversations.
    await assertSucceeds(setDoc(doc(db('alice'), 'enquiries/e3'), enquiry()));
    await assertFails(setDoc(doc(db('admin'), 'enquiries/e3/messages/m1'), { senderUid: 'admin', body: 'Hi', createdAt: now() }));
  });
});

// ------------------------------------------- repair shop sign-up and enquiries
describe('repair shop journey', () => {
  const shop = (extra = {}) => ({
    ...providerProfile('alice'),
    serviceModes: ['walk_in', 'home_visit'], serviceRadiusKm: 10,
    contact: { phone: '+254712345678', whatsapp: '+254712345678' },
    hours: { mon: '08:00-18:00', sat: '09:00-14:00' },
    businessId: null, searchTokens: ['pat'],
    ...extra,
  });

  test('a user adds the provider role, then creates and edits their shop', async () => {
    await assertFails(setDoc(doc(db('alice'), 'providers/alice'), shop()));
    await assertSucceeds(updateDoc(doc(db('alice'), 'users/alice'), { roles: ['user', 'provider'], updatedAt: now() }));
    await assertSucceeds(setDoc(doc(db('alice'), 'providers/alice'), shop()));
    await assertSucceeds(updateDoc(doc(db('alice'), 'providers/alice'), {
      headline: 'Laptops too', contact: { phone: '+254700000001' }, published: false, updatedAt: now(),
    }));
    await assertFails(updateDoc(doc(db('alice'), 'providers/alice'), { contact: { fax: '1' }, updatedAt: now() }));
    await assertFails(updateDoc(doc(db('alice'), 'providers/alice'), { serviceModes: ['teleport'], updatedAt: now() }));
    await assertFails(updateDoc(doc(db('alice'), 'providers/alice'), { verification: { status: 'verified' }, updatedAt: now() }));
  });

  test('a guest cannot become a provider', async () => {
    const anon = db('anon1', { firebase: { sign_in_provider: 'anonymous' } });
    await seed(env, { 'users/anon1': user(['user']) });
    await assertFails(updateDoc(doc(anon, 'users/anon1'), { roles: ['user', 'provider'], updatedAt: now() }));
  });

  test('a shop publishes, pauses and lists its own services', async () => {
    const svc = { ownerUid: 'pat', ownerType: 'provider', businessId: null, title: 'Screen swap', categoryId: 'phone-screen-repair',
      priceFrom: 2500, currency: 'KES', status: 'active', moderation: { status: 'ok' }, createdAt: now(), updatedAt: now() };
    await assertSucceeds(setDoc(doc(db('pat'), 'services/s1'), svc));
    await assertSucceeds(updateDoc(doc(db('pat'), 'services/s1'), { status: 'paused', updatedAt: now() }));
    await assertSucceeds(getDocs(query(collection(db('pat'), 'services'), where('ownerUid', '==', 'pat'))));
    await assertFails(getDoc(doc(db('mo'), 'services/s1')));
    await assertFails(updateDoc(doc(db('mo'), 'services/s1'), { status: 'active', updatedAt: now() }));
    await assertSucceeds(deleteDoc(doc(db('pat'), 'services/s1')));
  });

  test('guests can enquire; inboxes list by recipient and sender; both sides reply', async () => {
    await seed(env, { 'providers/pat': seededProvider('pat'), 'users/anon1': user(['user']) });
    const anon = db('anon1', { firebase: { sign_in_provider: 'anonymous' } });
    await assertSucceeds(setDoc(doc(anon, 'enquiries/e1'), {
      fromUid: 'anon1', fromName: 'Guest', recipientUid: 'pat', businessId: null,
      target: { type: 'provider', id: 'pat' }, subject: '', message: 'Screen broke',
      contactPreference: 'whatsapp', contactValue: '+254711111111', diagnosticSessionId: null,
      status: 'open', createdAt: now(), updatedAt: now(), lastMessageAt: now(),
    }));
    await assertSucceeds(getDocs(query(collection(db('pat'), 'enquiries'), where('recipientUid', '==', 'pat'))));
    await assertSucceeds(getDocs(query(collection(anon, 'enquiries'), where('fromUid', '==', 'anon1'))));
    await assertFails(getDocs(query(collection(db('mo'), 'enquiries'), where('recipientUid', '==', 'pat'))));

    const pat = db('pat');
    const pb = writeBatch(pat);
    pb.set(doc(pat, 'enquiries/e1/messages/m1'), { senderUid: 'pat', body: 'Bring it in', createdAt: now() });
    pb.update(doc(pat, 'enquiries/e1'), { status: 'responded', lastMessageAt: now(), updatedAt: now() });
    await assertSucceeds(pb.commit());

    const ab = writeBatch(anon);
    ab.set(doc(anon, 'enquiries/e1/messages/m2'), { senderUid: 'anon1', body: 'On my way', createdAt: now() });
    ab.update(doc(anon, 'enquiries/e1'), { lastMessageAt: now(), updatedAt: now() });
    await assertSucceeds(ab.commit());
    await assertSucceeds(getDocs(collection(db('pat'), 'enquiries/e1/messages')));
    await assertFails(getDocs(collection(db('mo'), 'enquiries/e1/messages')));
  });

  test('saved quick replies are private to the shop', async () => {
    const settings = { quickReplies: ['We are open till 6pm'], updatedAt: now() };
    await assertSucceeds(setDoc(doc(db('pat'), 'providers/pat/private/settings'), settings));
    await assertSucceeds(getDoc(doc(db('pat'), 'providers/pat/private/settings')));
    await assertFails(getDoc(doc(db('alice'), 'providers/pat/private/settings')));
    await assertFails(getDoc(doc(db(null), 'providers/pat/private/settings')));
    await assertFails(setDoc(doc(db('alice'), 'providers/alice/private/settings'), settings));
    await assertFails(setDoc(doc(db('pat'), 'providers/pat/private/settings'), { ...settings, secret: 1 }));
  });

  test('cannot enquire to yourself', async () => {
    await assertFails(setDoc(doc(db('pat'), 'enquiries/e1'), {
      fromUid: 'pat', fromName: 'Pat', recipientUid: 'pat', businessId: null,
      target: { type: 'provider', id: 'pat' }, subject: '', message: 'Hi',
      contactPreference: 'in_app', status: 'open', createdAt: now(), updatedAt: now(), lastMessageAt: now(),
    }));
  });

  test('a diagnosis records which shop and enquiry it led to', async () => {
    await seed(env, { 'diagnosticSessions/d1': { uid: 'alice', status: 'completed' } });
    await assertSucceeds(updateDoc(doc(db('alice'), 'diagnosticSessions/d1'), {
      outcome: { status: 'pending', providerId: 'pat', enquiryId: 'e1', reportedAt: now() }, updatedAt: now(),
    }));
    await assertSucceeds(updateDoc(doc(db('alice'), 'diagnosticSessions/d1'), {
      outcome: { status: 'resolved_with_provider', providerId: 'pat', enquiryId: 'e1', reportedAt: now() }, updatedAt: now(),
    }));
  });
});

describe('gadget seller journey', () => {
  const sellerProfile = (uid, extra = {}) => ({
    ownerUid: uid, displayName: 'Sam Gadgets', headline: 'Ex-UK laptops', bio: '', offers: ['sales'],
    productCategoryIds: ['phones', 'laptops'], delivery: true, brands: ['HP'], published: true, location: location(),
    contact: { phone: '+254712345678', whatsapp: '+254712345678' }, hours: { mon: '08:00-18:00' },
    photoURL: null, photoUrls: [], searchTokens: ['sam'], businessId: null,
    verification: { status: 'unverified' }, moderation: { status: 'ok' }, createdAt: now(), updatedAt: now(), ...extra,
  });
  const product = (owner, extra = {}) => ({
    ownerUid: owner, ownerType: 'seller', businessId: null, title: 'Galaxy A15', description: '', categoryId: 'phones',
    brand: 'Samsung', model: 'A15', condition: 'new', price: { amount: 18500, currency: 'KES' }, specs: {},
    availability: 'in_stock', status: 'active', location: location(), searchTokens: ['galaxy'],
    moderation: { status: 'ok' }, createdAt: now(), updatedAt: now(), ...extra,
  });

  test('a user adds the seller role, then creates and edits their seller profile', async () => {
    await assertFails(setDoc(doc(db('alice'), 'sellers/alice'), sellerProfile('alice')));
    await assertSucceeds(updateDoc(doc(db('alice'), 'users/alice'), { roles: ['user', 'seller'], updatedAt: now() }));
    await assertSucceeds(setDoc(doc(db('alice'), 'sellers/alice'), sellerProfile('alice')));
    await assertSucceeds(updateDoc(doc(db('alice'), 'sellers/alice'), { delivery: false, productCategoryIds: ['tvs'], published: false, updatedAt: now() }));
    await assertFails(updateDoc(doc(db('alice'), 'sellers/alice'), { offers: ['teleport'], updatedAt: now() }));
    await assertFails(updateDoc(doc(db('alice'), 'sellers/alice'), { offers: [], updatedAt: now() }));
    await assertFails(updateDoc(doc(db('alice'), 'sellers/alice'), { contact: { fax: '1' }, updatedAt: now() }));
    await assertFails(updateDoc(doc(db('alice'), 'sellers/alice'), { delivery: 'yes', updatedAt: now() }));
    await assertFails(updateDoc(doc(db('alice'), 'sellers/alice'), { verification: { status: 'verified' }, updatedAt: now() }));
    await assertFails(setDoc(doc(db('mo'), 'sellers/sam'), sellerProfile('sam')));
  });

  test('a business that repairs and sells keeps both profiles; the public reads only shown ones', async () => {
    await seed(env, { 'users/pat': user(['user', 'provider', 'seller']) });
    const pat = db('pat');
    const b = writeBatch(pat);
    b.set(doc(pat, 'providers/pat'), { ...providerProfile('pat'), offers: ['repairs', 'sales'], businessId: null });
    b.set(doc(pat, 'sellers/pat'), sellerProfile('pat', { offers: ['repairs', 'sales'], published: false }));
    await assertSucceeds(b.commit());
    await assertSucceeds(getDoc(doc(db(null), 'providers/pat')));
    await assertFails(getDoc(doc(db(null), 'sellers/pat')));
    await assertSucceeds(getDocs(query(collection(db(null), 'sellers'), where('published', '==', true), where('moderation.status', '==', 'ok'))));
  });

  test('instant reply settings: the business and, for the TechMtaani store, admins', async () => {
    const s = { enabled: true, ai: false, prices: true, faq: 'Warranty 3 months', updatedAt: now() };
    await assertSucceeds(setDoc(doc(db('sam'), 'providers/sam/private/autoReply'), s));
    await assertSucceeds(getDoc(doc(db('sam'), 'providers/sam/private/autoReply')));
    await assertFails(getDoc(doc(db('alice'), 'providers/sam/private/autoReply')));
    await assertFails(setDoc(doc(db('alice'), 'providers/sam/private/autoReply'), s));
    await assertFails(setDoc(doc(db('sam'), 'providers/sam/private/autoReply'), { ...s, extra: 1 }));
    await assertFails(setDoc(doc(db('sam'), 'providers/sam/private/autoReply'), { ...s, faq: 'x'.repeat(1501) }));
    await assertFails(setDoc(doc(db('sam'), 'providers/sam/private/autoReply'), { ...s, enabled: 'yes' }));
    await assertFails(setDoc(doc(db('mo'), 'providers/mo/private/autoReply'), s));
    await assertFails(setDoc(doc(db('sam'), 'autoReplies/e1'), { kind: 'note' }));
    await assertFails(setDoc(doc(db('alice'), 'providers/techmall/private/autoReply'), s));
    await assertSucceeds(setDoc(doc(db('admin'), 'providers/techmall/private/autoReply'), s));
    await assertSucceeds(getDoc(doc(db('admin'), 'providers/techmall/private/autoReply')));
    await assertFails(getDoc(doc(db('admin'), 'providers/sam/private/autoReply')));
  });

  test('quick replies work for a seller-only business', async () => {
    await assertSucceeds(setDoc(doc(db('sam'), 'providers/sam/private/settings'), { quickReplies: ['Yes, in stock'], updatedAt: now() }));
    await assertFails(setDoc(doc(db('mo'), 'providers/mo/private/settings'), { quickReplies: [], updatedAt: now() }));
  });

  test('a seller adds, edits, hides and deletes their own products', async () => {
    await assertSucceeds(setDoc(doc(db('sam'), 'listings/p1'), product('sam')));
    await assertSucceeds(setDoc(doc(db('sam'), 'listings/p2'), product('sam', { price: { currency: 'KES', priceOnRequest: true }, condition: 'used' })));
    await assertSucceeds(updateDoc(doc(db('sam'), 'listings/p1'), { availability: 'limited', updatedAt: now() }));
    await assertSucceeds(updateDoc(doc(db('sam'), 'listings/p1'), { status: 'paused', price: { amount: 17000, currency: 'KES' }, updatedAt: now() }));
    await assertSucceeds(getDocs(query(collection(db('sam'), 'listings'), where('ownerUid', '==', 'sam'))));
    await assertFails(updateDoc(doc(db('mo'), 'listings/p1'), { status: 'active', updatedAt: now() }));
    await assertSucceeds(deleteDoc(doc(db('sam'), 'listings/p2')));
  });

  test('products: bad prices and conditions are refused; photos are server-only', async () => {
    await assertFails(setDoc(doc(db('sam'), 'listings/x1'), product('sam', { price: { amount: -5, currency: 'KES' } })));
    await assertFails(setDoc(doc(db('sam'), 'listings/x2'), product('sam', { price: { amount: 5, currency: 'USD' } })));
    await assertFails(setDoc(doc(db('sam'), 'listings/x3'), product('sam', { condition: 'broken' })));
    await assertFails(setDoc(doc(db('sam'), 'listings/x4'), product('sam', { imageUrls: ['https://evil.example/x.png'] })));
    await assertFails(setDoc(doc(db('sam'), 'listings/x5'), product('sam', { seed: true })));
    await assertSucceeds(setDoc(doc(db('sam'), 'listings/p1'), product('sam')));
    await assertFails(updateDoc(doc(db('sam'), 'listings/p1'), { imageUrls: ['https://evil.example/x.png'], updatedAt: now() }));
    await assertFails(updateDoc(doc(db('sam'), 'listings/p1'), { stockImageUrl: 'https://evil.example/x.png', updatedAt: now() }));
  });

  test('customers and guests enquire about a product or a seller; it reaches the real owner', async () => {
    await seed(env, {
      'sellers/sam': { ...sellerProfile('sam'), createdAt: new Date(), updatedAt: new Date() },
      'listings/p1': { ...product('sam'), createdAt: new Date(), updatedAt: new Date() },
      'users/anon1': user(['user']),
    });
    const enquiry = (extra) => ({
      fromUid: 'anon1', fromName: 'Guest', recipientUid: 'sam', businessId: null, subject: 'About: Galaxy A15',
      message: 'Still available?', contactPreference: 'in_app', contactValue: null, diagnosticSessionId: null,
      status: 'open', createdAt: now(), updatedAt: now(), lastMessageAt: now(), ...extra,
    });
    const anon = db('anon1', { firebase: { sign_in_provider: 'anonymous' } });
    await assertSucceeds(setDoc(doc(anon, 'enquiries/e1'), enquiry({ target: { type: 'listing', id: 'p1' } })));
    await assertSucceeds(setDoc(doc(anon, 'enquiries/e2'), enquiry({ target: { type: 'seller', id: 'sam' } })));
    await assertFails(setDoc(doc(anon, 'enquiries/e3'), enquiry({ target: { type: 'listing', id: 'p1' }, recipientUid: 'mo' })));
    await assertSucceeds(getDocs(query(collection(db('sam'), 'enquiries'), where('recipientUid', '==', 'sam'))));
  });
});

// ------------------------------------------------- content and platform data
describe('admin area', () => {
  const sellerOf = (uid, extra = {}) => ({
    ownerUid: uid, displayName: 'Pat Repairs', offers: ['repairs', 'sales'], published: true, location: location(),
    verification: { status: 'pending', requestedAt: new Date() }, moderation: { status: 'ok' },
    createdAt: new Date(), updatedAt: new Date(), ...extra,
  });

  test('admins list every person and every business; others cannot', async () => {
    await seed(env, {
      'providers/pat': seededProvider('pat', { published: false }),
      'sellers/pat': sellerOf('pat', { published: false }),
    });
    await assertSucceeds(getDocs(collection(db('admin'), 'users')));
    await assertSucceeds(getDocs(collection(db('admin'), 'providers')));
    await assertSucceeds(getDocs(collection(db('admin'), 'sellers')));
    await assertFails(getDocs(collection(db('alice'), 'users')));
    await assertFails(getDocs(collection(db('alice'), 'providers')));
    await assertFails(getDocs(collection(db('sus'), 'users')));
  });

  test('verifying a business that repairs and sells updates both profiles with one log each', async () => {
    await seed(env, {
      'users/pat': user(['user', 'provider', 'seller']),
      'providers/pat': seededProvider('pat', { verification: { status: 'pending', requestedAt: new Date() } }),
      'sellers/pat': sellerOf('pat'),
    });
    const a = db('admin');
    const verification = { status: 'verified', reviewedBy: 'admin', reviewedAt: now() };
    const b = writeBatch(a);
    b.set(doc(a, 'auditLogs/vp'), { actorUid: 'admin', action: 'business.verify', targetPath: 'providers/pat', changes: { verification: 'verified' }, createdAt: now() });
    b.update(doc(a, 'providers/pat'), { verification, lastAuditLogId: 'vp', updatedAt: now() });
    b.set(doc(a, 'auditLogs/vs'), { actorUid: 'admin', action: 'business.verify', targetPath: 'sellers/pat', changes: { verification: 'verified' }, createdAt: now() });
    b.update(doc(a, 'sellers/pat'), { verification, lastAuditLogId: 'vs', updatedAt: now() });
    await assertSucceeds(b.commit());
    // One log cannot cover both profiles.
    const c = writeBatch(a);
    c.set(doc(a, 'auditLogs/one'), { actorUid: 'admin', action: 'business.reject', targetPath: 'providers/pat', createdAt: now() });
    c.update(doc(a, 'providers/pat'), { verification: { status: 'rejected', note: 'x' }, lastAuditLogId: 'one', updatedAt: now() });
    c.update(doc(a, 'sellers/pat'), { verification: { status: 'rejected', note: 'x' }, lastAuditLogId: 'one', updatedAt: now() });
    await assertFails(c.commit());
  });

  test('admin hides a business from customers; the owner cannot undo it or re-request while hidden is kept', async () => {
    await seed(env, { 'providers/pat': seededProvider('pat') });
    const a = db('admin');
    const b = writeBatch(a);
    b.set(doc(a, 'auditLogs/h1'), { actorUid: 'admin', action: 'business.suspend', targetPath: 'providers/pat', reason: 'Fake number', createdAt: now() });
    b.update(doc(a, 'providers/pat'), { moderation: { status: 'suspended', by: 'admin', at: now(), reason: 'Fake number' }, lastAuditLogId: 'h1', updatedAt: now() });
    await assertSucceeds(b.commit());
    await assertFails(getDoc(doc(db('alice'), 'providers/pat')));
    await assertFails(updateDoc(doc(db('pat'), 'providers/pat'), { moderation: { status: 'ok' }, updatedAt: now() }));
    await assertSucceeds(updateDoc(doc(db('pat'), 'providers/pat'), { verification: { status: 'pending', requestedAt: now() }, updatedAt: now() }));
    const snap = await assertSucceeds(getDoc(doc(db('pat'), 'providers/pat')));
    if (snap.get('moderation.status') !== 'suspended') throw new Error('moderation changed');
  });

  test('owner can ask again after a rejection, but not while verified', async () => {
    await seed(env, { 'providers/pat': seededProvider('pat', { verification: { status: 'rejected', note: 'No phone' } }) });
    await assertSucceeds(updateDoc(doc(db('pat'), 'providers/pat'), { verification: { status: 'pending', requestedAt: now() }, updatedAt: now() }));
    await seed(env, { 'providers/pat': seededProvider('pat', { verification: { status: 'verified' } }) });
    await assertFails(updateDoc(doc(db('pat'), 'providers/pat'), { verification: { status: 'pending', requestedAt: now() }, updatedAt: now() }));
  });

  test('only an admin, with a log per profile, marks a shop as a BNAK member', async () => {
    await seed(env, {
      'users/pat': user(['user', 'provider', 'seller']),
      'providers/pat': seededProvider('pat'),
      'sellers/pat': sellerOf('pat'),
      'users/bob': user(['user', 'provider']),
    });
    // The owner cannot give themselves the badge, on update or on create.
    await assertFails(updateDoc(doc(db('pat'), 'providers/pat'), { partners: ['bnak'], updatedAt: now() }));
    await assertFails(setDoc(doc(db('bob'), 'providers/bob'), { ...providerProfile('bob'), partners: ['bnak'] }));
    await assertSucceeds(setDoc(doc(db('bob'), 'providers/bob'), providerProfile('bob')));
    const a = db('admin');
    const b = writeBatch(a);
    b.set(doc(a, 'auditLogs/p1'), { actorUid: 'admin', action: 'business.partner.add', targetPath: 'providers/pat', changes: { partners: ['bnak'] }, createdAt: now() });
    b.update(doc(a, 'providers/pat'), { partners: ['bnak'], lastAuditLogId: 'p1', updatedAt: now() });
    b.set(doc(a, 'auditLogs/p2'), { actorUid: 'admin', action: 'business.partner.add', targetPath: 'sellers/pat', changes: { partners: ['bnak'] }, createdAt: now() });
    b.update(doc(a, 'sellers/pat'), { partners: ['bnak'], lastAuditLogId: 'p2', updatedAt: now() });
    await assertSucceeds(b.commit());
    // The owner keeps editing their page, but cannot remove the badge.
    await assertSucceeds(updateDoc(doc(db('pat'), 'providers/pat'), { bio: 'New bio', updatedAt: now() }));
    await assertFails(updateDoc(doc(db('pat'), 'providers/pat'), { partners: [], updatedAt: now() }));
    // No log, or an unknown partner: refused.
    await assertFails(updateDoc(doc(a, 'providers/pat'), { partners: [], updatedAt: now() }));
    const c = writeBatch(a);
    c.set(doc(a, 'auditLogs/p3'), { actorUid: 'admin', action: 'business.partner.add', targetPath: 'providers/pat', createdAt: now() });
    c.update(doc(a, 'providers/pat'), { partners: ['other'], lastAuditLogId: 'p3', updatedAt: now() });
    await assertFails(c.commit());
    // Admin removes it.
    const d = writeBatch(a);
    d.set(doc(a, 'auditLogs/p4'), { actorUid: 'admin', action: 'business.partner.remove', targetPath: 'providers/pat', createdAt: now() });
    d.update(doc(a, 'providers/pat'), { partners: [], lastAuditLogId: 'p4', updatedAt: now() });
    await assertSucceeds(d.commit());
  });

  test('admin suspends a person with a log; a suspended person can no longer write', async () => {
    const a = db('admin');
    const b = writeBatch(a);
    b.set(doc(a, 'auditLogs/s1'), { actorUid: 'admin', action: 'user.suspend', targetPath: 'users/alice', changes: { status: 'suspended' }, createdAt: now() });
    b.update(doc(a, 'users/alice'), { status: 'suspended', lastAuditLogId: 's1', updatedAt: now() });
    await assertSucceeds(b.commit());
    await assertFails(updateDoc(doc(db('alice'), 'users/alice'), { displayName: 'Still here', updatedAt: now() }));
  });
});

describe('content and platform', () => {
  test('articles: public reads published only; admin writes', async () => {
    await seed(env, {
      'articles/a1': { title: 'T', slug: 't', status: 'published', body: 'x' },
      'articles/a2': { title: 'D', slug: 'd', status: 'draft', body: 'x' },
    });
    await assertSucceeds(getDoc(doc(db(null), 'articles/a1')));
    await assertFails(getDoc(doc(db(null), 'articles/a2')));
    await assertFails(setDoc(doc(db('pat'), 'articles/a3'), { title: 'T', slug: 't', status: 'draft', body: 'x' }));
    await assertSucceeds(setDoc(doc(db('admin'), 'articles/a3'), { title: 'T', slug: 't', status: 'draft', body: 'x' }));
  });

  test('categories: public read, admin write', async () => {
    const cat = { kind: 'service', name: 'Phone repair', slug: 'phone-repair', active: true };
    await assertFails(setDoc(doc(db('alice'), 'categories/c1'), cat));
    await assertSucceeds(setDoc(doc(db('admin'), 'categories/c1'), cat));
    await assertSucceeds(getDoc(doc(db(null), 'categories/c1')));
  });

  test('reports: users file, admins resolve', async () => {
    const r = { reporterUid: 'alice', target: { type: 'listing', id: 'l1' }, reason: 'fraud', status: 'open', createdAt: now(), updatedAt: now() };
    await assertSucceeds(setDoc(doc(db('alice'), 'reports/r1'), r));
    await assertFails(getDoc(doc(db('mo'), 'reports/r1')));
    await assertFails(updateDoc(doc(db('alice'), 'reports/r1'), { status: 'dismissed', resolvedBy: 'alice', updatedAt: now() }));
    await assertSucceeds(updateDoc(doc(db('admin'), 'reports/r1'), { status: 'actioned', resolvedBy: 'admin', updatedAt: now() }));
  });

  test('config: public doc readable, writes audited; metrics admin-only', async () => {
    await seed(env, { 'config/public': { maintenance: false }, 'metrics/daily': { sao: 3 } });
    await assertSucceeds(getDoc(doc(db(null), 'config/public')));
    await assertFails(getDoc(doc(db('alice'), 'metrics/daily')));
    await assertSucceeds(getDoc(doc(db('admin'), 'metrics/daily')));
    await assertFails(setDoc(doc(db('admin'), 'config/public'), { maintenance: true, updatedAt: now() }));
  });

  test('notifications: owner reads and marks read; nobody creates', async () => {
    await seed(env, { 'users/alice/notifications/n1': { title: 'Hi' } });
    await assertSucceeds(getDoc(doc(db('alice'), 'users/alice/notifications/n1')));
    await assertFails(getDoc(doc(db('mo'), 'users/alice/notifications/n1')));
    await assertSucceeds(updateDoc(doc(db('alice'), 'users/alice/notifications/n1'), { readAt: now() }));
    await assertFails(setDoc(doc(db('alice'), 'users/alice/notifications/n2'), { title: 'spoof' }));
  });

  test('unknown collections are denied', async () => {
    await assertFails(setDoc(doc(db('admin'), 'random/x'), { a: 1 }));
  });
});

// ------------------------------------------------------------- shop links
describe('shop links', () => {
  beforeEach(async () => {
    await seed(env, {
      'providers/pat': seededProvider('pat'),
      'users/anon9': user(['user']),
    });
  });
  const link = (uid) => ({ ownerUid: uid, createdAt: now() });

  test('a shop takes a free name; anyone can read it', async () => {
    await assertSucceeds(setDoc(doc(db('pat'), 'shopLinks/patrepairs'), link('pat')));
    await assertSucceeds(getDoc(doc(db(), 'shopLinks/patrepairs')));
  });

  test('a name cannot be taken over, moved or deleted, even by its owner', async () => {
    await seed(env, { 'shopLinks/patrepairs': { ownerUid: 'pat', createdAt: new Date() } });
    await assertFails(setDoc(doc(db('sam'), 'shopLinks/patrepairs'), link('sam')));
    await assertFails(setDoc(doc(db('pat'), 'shopLinks/patrepairs'), link('pat')));
    await assertFails(deleteDoc(doc(db('pat'), 'shopLinks/patrepairs')));
    await assertFails(deleteDoc(doc(db('admin'), 'shopLinks/patrepairs')));
  });

  test('only for your own business, and only once you have one', async () => {
    await assertFails(setDoc(doc(db('pat'), 'shopLinks/notmine'), link('sam')));
    await assertFails(setDoc(doc(db('alice'), 'shopLinks/alicefix'), link('alice')));
    const anon = db('anon9', { firebase: { sign_in_provider: 'anonymous' } });
    await assertFails(setDoc(doc(anon, 'shopLinks/guestshop'), link('anon9')));
    await assertFails(setDoc(doc(db('sus'), 'shopLinks/susshop'), link('sus')));
  });

  test('a business creating its profile can take a name in the same batch', async () => {
    const sam = db('sam');
    const b = writeBatch(sam);
    b.set(doc(sam, 'sellers/sam'), {
      ownerUid: 'sam', displayName: 'Sam Gadgets', published: true, location: location(),
      verification: { status: 'unverified' }, moderation: { status: 'ok' }, createdAt: now(), updatedAt: now(),
    });
    b.set(doc(sam, 'shopLinks/samgadgets'), link('sam'));
    await assertSucceeds(b.commit());
  });

  test('bad and reserved names are refused; extra fields too', async () => {
    for (const name of ['ab', 'Pat', 'pat--fix', '-pat', 'pat-', 'admin', 'marketplace', 'sign-in', 'a'.repeat(41)])
      await assertFails(setDoc(doc(db('pat'), `shopLinks/${name}`), link('pat')));
    await assertFails(setDoc(doc(db('pat'), 'shopLinks/patfix'), { ...link('pat'), verified: true }));
  });

  test('a shop can own several names (old links keep working) and list them', async () => {
    await assertSucceeds(setDoc(doc(db('pat'), 'shopLinks/patrepairs'), link('pat')));
    await assertSucceeds(setDoc(doc(db('pat'), 'shopLinks/pat-ruiru'), link('pat')));
    const snap = await assertSucceeds(getDocs(query(collection(db('pat'), 'shopLinks'), where('ownerUid', '==', 'pat'))));
    if (snap.size !== 2) throw new Error(`expected 2 links, got ${snap.size}`);
  });
});

// ------------------------------------------------- 3.17 repeat customers
describe('repeat customers', () => {
  const seededEnquiry = (extra = {}) => ({
    fromUid: 'alice', fromName: 'Alice', recipientUid: 'pat', businessId: null, target: { type: 'provider', id: 'pat' },
    subject: 'Enquiry', message: 'Screen', contactPreference: 'in_app', contactValue: null, diagnosticSessionId: null,
    status: 'responded', createdAt: new Date(), updatedAt: new Date(), lastMessageAt: new Date(), shopRepliedAt: new Date(), ...extra,
  });
  const customer = (extra = {}) => ({
    shopUid: 'pat', name: 'Amina', phone: '+254712345678', customerUid: null, enquiryId: null, source: 'walk_in',
    consent: true, optedOut: false, visits: 1, lastVisitAt: now(), lastDevice: 'Samsung A14',
    createdAt: now(), updatedAt: now(), ...extra,
  });
  const job = (extra = {}) => ({
    shopUid: 'pat', shopName: 'Pat Repairs', customerId: 'pat_p_254712345678', customerName: 'Amina', customerUid: null,
    enquiryId: null, kind: 'repair', device: 'Samsung A14', work: 'Screen', price: 2500, warrantyDays: 30,
    warrantyEndsAt: new Date(Date.now() + 30 * 86400000), checkAt: null, checkNote: '', followedUp: [],
    remindersOff: false, reviewKey: 'k'.repeat(20), createdAt: now(), updatedAt: now(), ...extra,
  });
  const stored = (data) => ({ ...data, createdAt: new Date(), updatedAt: new Date(), ...(data.lastVisitAt ? { lastVisitAt: new Date() } : {}) });
  const review = (extra = {}) => ({
    shopUid: 'pat', reviewerUid: 'alice', reviewerName: 'Alice', rating: 5, text: 'Great', hidden: false,
    via: { type: 'enquiry', id: 'e1' }, createdAt: now(), updatedAt: now(), ...extra,
  });

  beforeEach(async () => {
    await seed(env, { 'providers/pat': seededProvider('pat'), 'enquiries/e1': seededEnquiry() });
  });

  test('a shop records a walk-in customer and job in one batch; only the shop reads them', async () => {
    const p = db('pat');
    const b = writeBatch(p);
    b.set(doc(p, 'customers/pat_p_254712345678'), customer());
    b.set(doc(p, 'jobs/j1'), job());
    await assertSucceeds(b.commit());
    await assertSucceeds(getDocs(query(collection(p, 'jobs'), where('shopUid', '==', 'pat'))));
    await assertSucceeds(getDocs(query(collection(p, 'customers'), where('shopUid', '==', 'pat'))));
    await assertFails(getDoc(doc(db('mo'), 'customers/pat_p_254712345678')));
    await assertFails(getDoc(doc(db('mo'), 'jobs/j1')));
    await assertFails(getDocs(query(collection(db('mo'), 'customers'), where('shopUid', '==', 'pat'))));
  });

  test('a phone number needs the customer\'s OK; non-shops and other shops cannot write', async () => {
    await assertFails(setDoc(doc(db('pat'), 'customers/pat_p_1'), customer({ consent: false })));
    await assertSucceeds(setDoc(doc(db('pat'), 'customers/pat_w_1'), customer({ phone: null, consent: false })));
    await assertFails(setDoc(doc(db('alice'), 'customers/alice_w_1'), customer({ shopUid: 'alice' })));
    await assertFails(setDoc(doc(db('sam'), 'customers/pat_w_2'), customer({ shopUid: 'sam' })));
    await assertFails(setDoc(doc(db('sam'), 'customers/sam_w_2'), customer({ shopUid: 'pat' })));
  });

  test('a job may name a customer account only through that customer\'s enquiry to this shop', async () => {
    await seed(env, { 'customers/pat_u_alice': stored(customer({ customerUid: 'alice', enquiryId: 'e1', source: 'enquiry' })) });
    await assertSucceeds(setDoc(doc(db('pat'), 'jobs/j1'), job({ customerId: 'pat_u_alice', customerUid: 'alice', enquiryId: 'e1' })));
    await assertFails(setDoc(doc(db('pat'), 'jobs/j2'), job({ customerId: 'pat_u_alice', customerUid: 'mo', enquiryId: 'e1' })));
    await assertFails(setDoc(doc(db('pat'), 'jobs/j3'), job({ customerId: 'pat_u_alice', customerUid: 'alice', enquiryId: null })));
    await assertFails(setDoc(doc(db('pat'), 'customers/pat_u_mo'), customer({ customerUid: 'mo', enquiryId: 'e1' })));
    // The customer sees their own device, and can switch reminders off, nothing else.
    await assertSucceeds(getDocs(query(collection(db('alice'), 'jobs'), where('customerUid', '==', 'alice'))));
    await assertSucceeds(updateDoc(doc(db('alice'), 'jobs/j1'), { remindersOff: true, updatedAt: now() }));
    await assertFails(updateDoc(doc(db('alice'), 'jobs/j1'), { price: 1, updatedAt: now() }));
  });

  test('the shop ticks off follow-ups but cannot touch the server\'s reminder log or who the customer is', async () => {
    await seed(env, { 'customers/pat_p_254712345678': stored(customer()), 'jobs/j1': stored(job()) });
    await assertSucceeds(updateDoc(doc(db('pat'), 'jobs/j1'), { followedUp: ['thanks'], updatedAt: now() }));
    await assertFails(updateDoc(doc(db('pat'), 'jobs/j1'), { followedUp: ['spam'], updatedAt: now() }));
    await assertFails(updateDoc(doc(db('pat'), 'jobs/j1'), { reminded: { warranty: new Date() }, updatedAt: now() }));
    await assertFails(updateDoc(doc(db('pat'), 'jobs/j1'), { customerUid: 'alice', updatedAt: now() }));
    await assertFails(setDoc(doc(db('pat'), 'jobs/j2'), job({ customerId: 'sam_w_1' })));
  });

  test('reviews: public, only from real customers, one per person per shop', async () => {
    await assertSucceeds(setDoc(doc(db('alice'), 'reviews/pat_alice'), review()));
    await assertSucceeds(getDocs(query(collection(db(null), 'reviews'), where('shopUid', '==', 'pat'), where('hidden', '==', false))));
    await assertFails(setDoc(doc(db('mo'), 'reviews/pat_mo'), review({ reviewerUid: 'mo' })));
    await assertFails(setDoc(doc(db('alice'), 'reviews/pat_x'), review()));
    await assertFails(setDoc(doc(db('alice'), 'reviews/pat_alice2'), review({ rating: 6 })));
    await assertFails(setDoc(doc(db('pat'), 'reviews/pat_pat'), review({ reviewerUid: 'pat' })));
    await assertSucceeds(updateDoc(doc(db('alice'), 'reviews/pat_alice'), { rating: 4, updatedAt: now() }));
    await assertFails(updateDoc(doc(db('alice'), 'reviews/pat_alice'), { hidden: true, updatedAt: now() }));
  });

  test('an enquiry the shop never answered cannot be used to review it (stops throwaway guest enquiries)', async () => {
    await seed(env, { 'enquiries/e2': seededEnquiry({ status: 'open', shopRepliedAt: null }), 'enquiries/e3': (({ shopRepliedAt, ...rest }) => rest)(seededEnquiry()) });
    await assertFails(setDoc(doc(db('alice'), 'reviews/pat_alice'), review({ via: { type: 'enquiry', id: 'e2' } })));
    await assertFails(setDoc(doc(db('alice'), 'reviews/pat_alice'), review({ via: { type: 'enquiry', id: 'e3' } })));
    // The customer cannot mark the reply themselves; the shop's side can.
    await assertFails(updateDoc(doc(db('alice'), 'enquiries/e2'), { shopRepliedAt: now(), updatedAt: now() }));
    await assertFails(updateDoc(doc(db('pat'), 'enquiries/e2'), { shopRepliedAt: new Date(2020, 1, 1), updatedAt: now() }));
    await assertSucceeds(updateDoc(doc(db('pat'), 'enquiries/e2'), { status: 'responded', shopRepliedAt: now(), lastMessageAt: now(), updatedAt: now() }));
    await assertSucceeds(setDoc(doc(db('alice'), 'reviews/pat_alice'), review({ via: { type: 'enquiry', id: 'e2' } })));
  });

  test('a walk-in reviews with the key from the shop\'s link; a wrong key fails', async () => {
    await seed(env, { 'jobs/j1': stored(job()) });
    await assertSucceeds(setDoc(doc(db('mo'), 'reviews/pat_mo'), review({ reviewerUid: 'mo', via: { type: 'job', id: 'j1', key: 'k'.repeat(20) } })));
    await assertFails(setDoc(doc(db('bea'), 'reviews/pat_bea'), review({ reviewerUid: 'bea', via: { type: 'job', id: 'j1', key: 'wrong-key-123456' } })));
    await assertFails(setDoc(doc(db('bea'), 'reviews/pat_bea'), review({ reviewerUid: 'bea', via: { type: 'job', id: 'j1' } })));
  });

  test('an admin hides a review with an audit log; hidden reviews leave the public list', async () => {
    await seed(env, { 'reviews/pat_alice': stored(review()) });
    const a = db('admin');
    await assertFails(updateDoc(doc(a, 'reviews/pat_alice'), { hidden: true, updatedAt: now() }));
    const b = writeBatch(a);
    b.set(doc(a, 'auditLogs/r1'), { actorUid: 'admin', action: 'review.hide', targetPath: 'reviews/pat_alice', changes: { hidden: true }, createdAt: now() });
    b.update(doc(a, 'reviews/pat_alice'), { hidden: true, lastAuditLogId: 'r1', updatedAt: now() });
    await assertSucceeds(b.commit());
    await assertFails(getDoc(doc(db(null), 'reviews/pat_alice')));
    await assertSucceeds(getDoc(doc(db('alice'), 'reviews/pat_alice')));
  });

  test('saved shops: the customer saves and removes; the shop can count them', async () => {
    const saved = { customerUid: 'alice', shopUid: 'pat', shopName: 'Pat Repairs', shopPath: '/nearby/shop/pat', createdAt: now() };
    await assertSucceeds(setDoc(doc(db('alice'), 'savedShops/alice_pat'), saved));
    await assertFails(setDoc(doc(db('alice'), 'savedShops/alice_nobody'), { ...saved, shopUid: 'nobody' }));
    await assertFails(setDoc(doc(db('alice'), 'savedShops/mo_pat'), saved));
    await assertFails(setDoc(doc(db('alice'), 'savedShops/alice_pat'), { ...saved, shopPath: 'https://evil.example' }));
    await assertSucceeds(getDocs(query(collection(db('pat'), 'savedShops'), where('shopUid', '==', 'pat'))));
    await assertFails(getDocs(query(collection(db('mo'), 'savedShops'), where('shopUid', '==', 'pat'))));
    await assertSucceeds(deleteDoc(doc(db('alice'), 'savedShops/alice_pat')));
  });
});

// ------------------------------------------------------------------ shop views
describe('shop views and email settings', () => {
  const today = Math.floor(Date.now() / 86_400_000);
  beforeEach(async () => { await seed(env, { 'providers/pat': seededProvider('pat') }); });

  test('any visitor adds one view or tap a day to a real shop; only the shop and admins read them', async () => {
    const id = `pat_${today}`;
    await assertSucceeds(setDoc(doc(db(null), `shopViews/${id}`), { shopUid: 'pat', day: today, views: 1 }));
    await assertSucceeds(updateDoc(doc(db('alice'), `shopViews/${id}`), { views: 2 }));
    await assertSucceeds(updateDoc(doc(db('alice'), `shopViews/${id}`), { whatsapp: 1 }));
    await assertFails(updateDoc(doc(db('alice'), `shopViews/${id}`), { views: 10 }));
    await assertFails(updateDoc(doc(db('alice'), `shopViews/${id}`), { views: 3, calls: 1 }));
    await assertFails(updateDoc(doc(db('alice'), `shopViews/${id}`), { shopUid: 'mo' }));
    await assertFails(updateDoc(doc(db('pat'), `shopViews/${id}`), { views: 3 })); // not its own visits
    await assertSucceeds(getDoc(doc(db('pat'), `shopViews/${id}`)));
    await assertSucceeds(getDoc(doc(db('admin'), `shopViews/${id}`)));
    await assertFails(getDoc(doc(db('alice'), `shopViews/${id}`)));
    await assertFails(getDoc(doc(db(null), `shopViews/${id}`)));
  });

  test('a new day starts at 1, for a shop that exists, on today\'s document only', async () => {
    await assertFails(setDoc(doc(db(null), `shopViews/pat_${today}`), { shopUid: 'pat', day: today, views: 5 }));
    await assertFails(setDoc(doc(db(null), `shopViews/pat_${today}`), { shopUid: 'pat', day: today, views: 1, calls: 1 }));
    await assertFails(setDoc(doc(db(null), `shopViews/nobody_${today}`), { shopUid: 'nobody', day: today, views: 1 }));
    await assertFails(setDoc(doc(db(null), `shopViews/pat_${today - 9}`), { shopUid: 'pat', day: today - 9, views: 1 }));
    await assertFails(setDoc(doc(db(null), `shopViews/pat_x`), { shopUid: 'pat', day: today, views: 1 }));
    await assertFails(setDoc(doc(db('pat'), `shopViews/pat_${today}`), { shopUid: 'pat', day: today, views: 1 }));
  });

  test('anyone adds one count a day to a group link; only admins read them', async () => {
    const id = `stage-ruiru_${today}`;
    await assertSucceeds(setDoc(doc(db(null), `refStats/${id}`), { ref: 'stage-ruiru', day: today, visits: 1 }));
    await assertSucceeds(updateDoc(doc(db('alice'), `refStats/${id}`), { checks: 1 }));
    await assertSucceeds(updateDoc(doc(db(null), `refStats/${id}`), { visits: 2 }));
    await assertFails(updateDoc(doc(db('alice'), `refStats/${id}`), { visits: 9 }));
    await assertFails(updateDoc(doc(db('alice'), `refStats/${id}`), { visits: 3, enquiries: 1 }));
    await assertFails(updateDoc(doc(db('alice'), `refStats/${id}`), { ref: 'other' }));
    await assertSucceeds(getDoc(doc(db('admin'), `refStats/${id}`)));
    await assertFails(getDoc(doc(db('alice'), `refStats/${id}`)));
    await assertFails(getDoc(doc(db(null), `refStats/${id}`)));
    await assertFails(setDoc(doc(db(null), `refStats/stage-x_${today}`), { ref: 'stage-x', day: today, visits: 5 }));
    await assertFails(setDoc(doc(db(null), `refStats/Bad Ref_${today}`), { ref: 'Bad Ref', day: today, visits: 1 }));
    await assertFails(setDoc(doc(db(null), `refStats/stage-x_${today - 9}`), { ref: 'stage-x', day: today - 9, visits: 1 }));
    await assertFails(setDoc(doc(db(null), `refStats/other_${today}`), { ref: 'stage-x', day: today, visits: 1 }));
  });

  test('email settings are server only', async () => {
    await assertFails(getDoc(doc(db('pat'), 'emailPrefs/pat')));
    await assertFails(setDoc(doc(db('pat'), 'emailPrefs/pat'), { off: true }));
  });
});
