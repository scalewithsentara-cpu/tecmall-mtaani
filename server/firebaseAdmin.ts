import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

/**
 * Firebase Admin SDK for server functions. Credentials come from env vars set in
 * the Vercel project (never committed). Either:
 *   FIREBASE_SERVICE_ACCOUNT  the whole service account JSON file, pasted as-is (simplest)
 * or the three separate fields:
 *   FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY
 * plus FIREBASE_STORAGE_BUCKET when photo uploads are on.
 * With FIREBASE_AUTH_EMULATOR_HOST / FIRESTORE_EMULATOR_HOST set, it talks to the
 * local emulators and needs only the project id.
 */

export function usingEmulators(): boolean {
  return Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
}

type ServiceAccount = { project_id?: string; client_email?: string; private_key?: string };

function serviceAccount(): ServiceAccount {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return {};
  try {
    return JSON.parse(raw) as ServiceAccount;
  } catch {
    console.error('FIREBASE_SERVICE_ACCOUNT is not valid JSON');
    return {};
  }
}

function projectId(): string | undefined {
  return process.env.FIREBASE_PROJECT_ID || serviceAccount().project_id || process.env.VITE_FIREBASE_PROJECT_ID;
}

function clientEmail(): string | undefined {
  return process.env.FIREBASE_CLIENT_EMAIL || serviceAccount().client_email;
}

function privateKey(): string | undefined {
  // Vercel stores multi-line values with literal \n.
  return (process.env.FIREBASE_PRIVATE_KEY || serviceAccount().private_key)?.replace(/\\n/g, '\n');
}

export function adminConfigured(): boolean {
  if (usingEmulators()) return Boolean(projectId());
  return Boolean(projectId() && clientEmail() && privateKey());
}

let app: App | undefined;

export function adminApp(): App {
  if (app) return app;
  app = getApps()[0];
  if (app) return app;
  const storageBucket = process.env.FIREBASE_STORAGE_BUCKET || process.env.VITE_FIREBASE_STORAGE_BUCKET;
  if (usingEmulators()) {
    app = initializeApp({ projectId: projectId(), storageBucket });
  } else {
    app = initializeApp({
      credential: cert({ projectId: projectId(), clientEmail: clientEmail(), privateKey: privateKey() }),
      storageBucket,
    });
  }
  return app;
}

export const adminAuth = () => getAuth(adminApp());
export const adminDb = () => getFirestore(adminApp());
export const adminBucket = () => getStorage(adminApp()).bucket();
