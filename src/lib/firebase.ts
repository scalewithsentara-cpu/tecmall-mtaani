import { initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';

/**
 * Firebase client setup. Nothing secret lives here: the Firebase web config only
 * identifies the project (it ships in every page anyway), and access is enforced by
 * Auth + Firestore/Storage security rules.
 *
 * VITE_FIREBASE_* env vars win when set (local emulators, another project). Otherwise
 * the app uses the production TechMtaani project below, so a deploy needs no client env vars.
 */
const PRODUCTION = {
  apiKey: 'AIzaSyCJwfH7nfhYytsEBJUei5ijAudtQraA0qI',
  authDomain: 'techmall-9d627.firebaseapp.com',
  projectId: 'techmall-9d627',
  // Photo uploads need Cloud Storage, which needs the Blaze plan on new projects.
  // Set this to 'techmall-9d627.firebasestorage.app' once Storage is turned on.
  storageBucket: '',
  messagingSenderId: '812381186597',
  appId: '1:812381186597:web:75ece3e4ba4846739cedcc',
};

const env = import.meta.env;
const config = env.VITE_FIREBASE_API_KEY
  ? {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    }
  : PRODUCTION;

/** True once the required env vars are filled in. The UI shows a setup notice otherwise. */
export const isFirebaseConfigured = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(config);
  auth = getAuth(app);
  db = getFirestore(app);
  storage = config.storageBucket ? getStorage(app) : null;
  if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    if (storage) connectStorageEmulator(storage, '127.0.0.1', 9199);
  }
}

export { app, auth, db, storage };
