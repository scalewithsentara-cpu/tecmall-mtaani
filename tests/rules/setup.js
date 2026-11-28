import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, serverTimestamp, GeoPoint } from 'firebase/firestore';

const root = fileURLToPath(new URL('../../', import.meta.url));

export async function createEnv() {
  return initializeTestEnvironment({
    projectId: 'demo-techmall',
    firestore: { rules: readFileSync(root + 'firestore.rules', 'utf8') },
    storage: { rules: readFileSync(root + 'storage.rules', 'utf8') },
  });
}

// Seed documents with rules disabled.
export async function seed(env, docs) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const [path, data] of Object.entries(docs)) {
      await setDoc(doc(db, path), data);
    }
  });
}

export const now = () => serverTimestamp();

export const user = (roles = ['user'], status = 'active') => ({
  displayName: 'Test', roles, status, createdAt: new Date(), updatedAt: new Date(),
});

export const location = () => ({
  geo: new GeoPoint(-1.2864, 36.8172), geohash: 'kzf0tt', area: 'CBD', city: 'Nairobi', country: 'KE',
});

export const baseUsers = {
  'users/alice': user(['user']),
  'users/pat': user(['user', 'provider']),
  'users/sam': user(['user', 'seller']),
  'users/bea': user(['user', 'business']),
  'users/mo': user(['user']),
  'users/admin': user(['user', 'admin']),
  'users/sus': user(['user', 'provider'], 'suspended'),
};
