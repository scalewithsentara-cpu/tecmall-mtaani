import { auth } from './firebase';
import { savedRef } from './signupSource';

/**
 * Asks the server to send this account its one-time welcome email. Fire and forget:
 * the server sends each kind at most once per account, so calling it again is harmless,
 * and a failure never gets in the way of signing up.
 */
export function sendWelcomeEmail(kind: 'customer' | 'business'): void {
  const me = auth?.currentUser;
  if (!me || me.isAnonymous || !me.email) return;
  void me
    .getIdToken()
    .then((token) =>
      fetch('/api/welcome-email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ kind, ref: savedRef() ?? undefined }),
        keepalive: true,
      }),
    )
    .catch((err) => console.warn('Could not send welcome email', err));
}
