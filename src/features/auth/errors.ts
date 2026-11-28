import { FirebaseError } from 'firebase/app';

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'That email and password do not match an account.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/user-not-found': 'No account uses that email.',
  'auth/wrong-password': 'That password is not right.',
  'auth/email-already-in-use': 'An account with that email already exists. Try signing in.',
  'auth/weak-password': 'Use a password with at least 6 characters.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/popup-closed-by-user': 'The Google sign-in window was closed before finishing.',
  'auth/network-request-failed': 'Network problem. Check your connection and try again.',
};

export function authErrorMessage(err: unknown): string {
  if (err instanceof FirebaseError) return MESSAGES[err.code] ?? 'Something went wrong. Please try again.';
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}
