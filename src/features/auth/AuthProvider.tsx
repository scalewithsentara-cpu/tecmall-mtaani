import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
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

type AuthState = {
  user: User | null;
  /** From users/{uid}.roles. Empty while signed out or before the profile loads. */
  roles: Role[];
  status: AccountStatus | null;
  hasRole: (role: Role) => boolean;
  loading: boolean;
  configured: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  /** Guest access, e.g. to try Smart Diagnostics before creating an account. */
  signInAnonymously: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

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

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (next) => {
      setUser(next);
      setProfileReady(!next);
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
        await signInWithEmailAndPassword(requireAuth(), email, password);
      },
      async signUpWithEmail(name, email, password) {
        const cred = await createUserWithEmailAndPassword(requireAuth(), email, password);
        if (name) await updateProfile(cred.user, { displayName: name });
        await ensureUserProfile(cred.user, name || undefined);
      },
      async signInWithGoogle() {
        await signInWithPopup(requireAuth(), new GoogleAuthProvider());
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
    [user, roles, status, authReady, profileReady],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
