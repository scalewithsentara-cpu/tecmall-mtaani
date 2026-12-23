import { app } from './firebase';
import { fromRestFields, type RestValue } from '../../shared/firestoreRest';

/**
 * Reads one document that anyone may read, with a single plain request. The Firestore SDK
 * first waits for the sign-in check and then opens a live connection, which takes several
 * seconds on a slow network: too long for someone who just tapped a link in a chat.
 * Null when it does not exist.
 */
export async function getPublicDoc(path: string): Promise<Record<string, unknown> | null> {
  const host = import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true' ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com';
  const res = await fetch(`${host}/v1/projects/${app?.options.projectId}/databases/(default)/documents/${path}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Could not read ${path}: ${res.status}`);
  return fromRestFields(((await res.json()) as { fields?: Record<string, RestValue> }).fields);
}
