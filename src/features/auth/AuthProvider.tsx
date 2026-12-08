import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  linkWithCredential,
  linkWithPopup,
  signInWithCredential,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInAnonymously as fbSignInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../../lib/firebase';
import { toRoles, toStatus, type AccountStatus, type Role } from './roles';
import { ensureUserProfile } from './userProfile';
import { sendWelcomeEmail } from '../../lib/welcomeEmail';

type AuthState = {
  user: User | null;
  /** From users/{uid}.roles. Empty while signed out or before the profile loads. */
  roles: Role[];
  status: AccountStatus | null;
  hasRole: (role: Role) => boolean;
  loading: boolean;
  configured: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  /** welcome: false skips the customer welcome email (a shop gets its own once it lists). */
  signUpWithEmail: (name: string, email: string, password: string, opts?: { welcome?: boolean }) => Promise<void>;
  signInWithGoogle: (opts?: { welcome?: boolean }) => Promise<void>;
  /** Guest access, e.g. to try Smart Diagnostics before creating an account. */
  signInAnonymously: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

/**
 * Keeping a guest's enquiries and diagnoses when they sign up or sign in.
 * A new account is LINKED to the guest, so the uid (and everything on it) stays.
 * An existing account gets a new uid, so the server moves the guest's documents over.
 */
async function mergeGuestInto(guestToken: string | null) {
  const me = auth?.currentUser;
  if (!guestToken || !me || me.isAnonymous) return;
  try {
    await fetch('/api/merge-guest', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${await me.getIdToken()}` },
      body: JSON.stringify({ guestToken }),
    });
  } catch (err) {
    console.warn('Could not keep guest history', err);
  }
}

async function guestToken(): Promise<string | null> {
  const me = auth?.currentUser;
  return me?.isAnonymous ? me.getIdToken().catch(() => null) : null;
}

function requireAuth() {
  if (!auth) throw new Error('Firebase is not configured. Copy .env.example to .env.local and fill it in.');
  return auth;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [roles, setRoles] = useState<Role[]>([]);
  const [status, setStatus] = useState<AccountStatus | null>(null);
  const [profileReady, setProfileReady] = useState(true);
  const [tokenVersion, setTokenVersion] = useState(0);

  useEffect(() => {
    if (!auth) return;
    // onIdTokenChanged (not onAuthStateChanged) so a guest who links a new account,
    // keeping the same user object, still re-renders as signed in.
    let lastUid: string | undefined;
    return onIdTokenChanged(auth, (next) => {
      if (next?.uid !== lastUid) setProfileReady(!next);
      lastUid = next?.uid;
      setUser(next);
      setTokenVersion((v) => v + 1);
      setAuthReady(true);
    });
  }, []);

  // Subscribe to users/{uid}; create it on first sign-in.
  useEffect(() => {
    if (!user || !db) {
      setRoles([]);
      setStatus(null);
      return;
    }
    return onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (!snap.exists()) {
          if (!snap.metadata.fromCache) {
            ensureUserProfile(user).catch((err) => console.error('Could not create user profile', err));
          }
          return;
        }
        const data = snap.data();
        setRoles(toRoles(data.roles));
        setStatus(toStatus(data.status));
        setProfileReady(true);
      },
      (err) => {
        console.error('Could not load user profile', err);
        setRoles(['user']);
        setStatus(null);
        setProfileReady(true);
      },
    );
  }, [user]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      roles,
      status,
      hasRole: (role) => status === 'active' && roles.includes(role),
      loading: !authReady || !profileReady,
      configured: isFirebaseConfigured,
      async signInWithEmail(email, password) {
        const guest = await guestToken();
        await signInWithEmailAndPassword(requireAuth(), email, password);
        await mergeGuestInto(guest);
      },
      async signUpWithEmail(name, email, password, opts) {
        const a = requireAuth();
        const current = a.currentUser;
        const cred = current?.isAnonymous
          ? await linkWithCredential(current, EmailAuthProvider.credential(email, password))
          : await createUserWithEmailAndPassword(a, email, password);
        if (name) await updateProfile(cred.user, { displayName: name });
        await ensureUserProfile(cred.user, name || undefined);
        if (opts?.welcome !== false) sendWelcomeEmail('customer');
      },
      async signInWithGoogle(opts) {
        const a = requireAuth();
        const current = a.currentUser;
        if (!current?.isAnonymous) {
          const cred = await signInWithPopup(a, new GoogleAuthProvider());
          if (getAdditionalUserInfo(cred)?.isNewUser && opts?.welcome !== false) sendWelcomeEmail('customer');
          return;
        }
        try {
          const cred = await linkWithPopup(current, new GoogleAuthProvider());
          await ensureUserProfile(cred.user, cred.user.displayName ?? undefined);
          if (opts?.welcome !== false) sendWelcomeEmail('customer');
        } catch (err) {
          // That Google account already has a TechMtaani account: sign in to it and move the guest's things.
          const existing = GoogleAuthProvider.credentialFromError(err as Parameters<typeof GoogleAuthProvider.credentialFromError>[0]);
          if ((err as { code?: string }).code !== 'auth/credential-already-in-use' || !existing) throw err;
          const guest = await guestToken();
          await signInWithCredential(a, existing);
          await mergeGuestInto(guest);
        }
      },
      async signInAnonymously() {
        await fbSignInAnonymously(requireAuth());
      },
      async resetPassword(email) {
        await sendPasswordResetEmail(requireAuth(), email);
      },
      async signOut() {
        await fbSignOut(requireAuth());
      },
    }),
    // tokenVersion: re-render consumers when a guest becomes a full account (same object).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, roles, status, authReady, profileReady, tokenVersion],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
