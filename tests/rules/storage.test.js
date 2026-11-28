import { test, before, after, beforeEach } from 'node:test';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { ref, uploadBytes, getBytes } from 'firebase/storage';
import { createEnv, seed, baseUsers } from './setup.js';

let env;
const storage = (uid) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).storage();
const png = new Uint8Array([137, 80, 78, 71]);
const img = { contentType: 'image/png' };

before(async () => { env = await createEnv(); });
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.clearStorage();
  await seed(env, {
    ...baseUsers,
    'businesses/b1': { ownerUid: 'bea', memberUids: ['bea'] },
  });
});

test('diagnostic uploads are private to the owner and admins', async () => {
  await assertSucceeds(uploadBytes(ref(storage('alice'), 'diagnostics/alice/s1/a.png'), png, img));
  await assertFails(uploadBytes(ref(storage('mo'), 'diagnostics/alice/s1/b.png'), png, img));
  await assertFails(uploadBytes(ref(storage('alice'), 'diagnostics/alice/s1/c.exe'), png, { contentType: 'application/octet-stream' }));
  await assertFails(getBytes(ref(storage('mo'), 'diagnostics/alice/s1/a.png')));
  await assertFails(getBytes(ref(storage(null), 'diagnostics/alice/s1/a.png')));
  await assertSucceeds(getBytes(ref(storage('alice'), 'diagnostics/alice/s1/a.png')));
  await assertSucceeds(getBytes(ref(storage('admin'), 'diagnostics/alice/s1/a.png')));
});

test('suspended users cannot upload', async () => {
  await assertFails(uploadBytes(ref(storage('sus'), 'diagnostics/sus/s1/a.png'), png, img));
});

test('public images: anyone reads, owner writes', async () => {
  await assertSucceeds(uploadBytes(ref(storage('sam'), 'public/users/sam/listings/l1/1.png'), png, img));
  await assertFails(uploadBytes(ref(storage('mo'), 'public/users/sam/listings/l1/2.png'), png, img));
  await assertSucceeds(getBytes(ref(storage(null), 'public/users/sam/listings/l1/1.png')));
});

test('business images: members write', async () => {
  await assertSucceeds(uploadBytes(ref(storage('bea'), 'public/businesses/b1/logo.png'), png, img));
  await assertFails(uploadBytes(ref(storage('sam'), 'public/businesses/b1/logo2.png'), png, img));
});

test('verification documents are private', async () => {
  await assertSucceeds(uploadBytes(ref(storage('pat'), 'verification/pat/id.pdf'), png, { contentType: 'application/pdf' }));
  await assertFails(getBytes(ref(storage('mo'), 'verification/pat/id.pdf')));
  await assertSucceeds(getBytes(ref(storage('admin'), 'verification/pat/id.pdf')));
});
