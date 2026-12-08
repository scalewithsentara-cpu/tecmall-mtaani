import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { authErrorMessage } from './errors';
import { Logo } from '../../components/ui/Logo';

type Mode = 'sign-in' | 'sign-up' | 'reset';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
    </svg>
  );
}

export function SignInPage() {
  const { user, configured, signInWithEmail, signUpWithEmail, signInWithGoogle, resetPassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  // Shops signing up from the Business Hub get the shop welcome once they list, not both.
  const welcome = !from.startsWith('/business');

  const [mode, setMode] = useState<Mode>('sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (user && !user.isAnonymous) return <Navigate to={from} replace />;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (mode === 'reset') {
      run(async () => {
        await resetPassword(email);
        setNotice('If that email has an account, a reset link is on its way.');
      });
      return;
    }
    run(async () => {
      if (mode === 'sign-up') await signUpWithEmail(name.trim(), email, password, { welcome });
      else await signInWithEmail(email, password);
      navigate(from, { replace: true });
    });
  }

  const title = mode === 'sign-up' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : 'Welcome back';

  return (
    <div className="flex min-h-dvh items-center justify-center bg-brand-navy px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo tone="light" />
        </div>
        <div className="card p-6 sm:p-8">
          <h1 className="text-2xl font-bold">{title}</h1>
          {user?.isAnonymous && mode !== 'reset' && (
            <p className="mt-2 rounded-xl bg-brand-blue-50 px-3 py-2 text-sm text-brand-navy">
              Your enquiries and diagnoses from this visit will be kept in your account.
            </p>
          )}
          {!configured && (
            <p className="mt-3 rounded-xl bg-brand-yellow/30 px-3 py-2 text-sm">
              Sign-in is disabled until Firebase is configured in <code className="font-mono">.env.local</code>.
            </p>
          )}

          {mode !== 'reset' && (
            <>
              <button type="button" className="btn-ghost mt-5 w-full" disabled={busy || !configured} onClick={() => run(async () => { await signInWithGoogle({ welcome }); navigate(from, { replace: true }); })}>
                <GoogleIcon /> Continue with Google
              </button>
              <div className="my-5 flex items-center gap-3 text-sm text-ink-muted">
                <span className="h-px flex-1 bg-brand-navy/10" /> or <span className="h-px flex-1 bg-brand-navy/10" />
              </div>
            </>
          )}

          <form onSubmit={onSubmit} className="space-y-3" noValidate={false}>
            {mode === 'sign-up' && (
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Name</span>
                <input className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              </label>
            )}
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Email</span>
              <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            {mode !== 'reset' && (
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Password</span>
                <input
                  className="input"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
            )}

            {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
            {notice && <p role="status" className="text-sm font-medium text-emerald-700">{notice}</p>}

            <button type="submit" className="btn-primary w-full" disabled={busy || !configured}>
              {busy ? 'Please wait…' : mode === 'sign-up' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}
            </button>
          </form>

          <div className="mt-5 flex flex-col items-center gap-2 text-sm">
            {mode === 'sign-in' && (
              <>
                <button type="button" className="text-brand-blue hover:underline" onClick={() => setMode('reset')}>Forgot password?</button>
                <span className="text-ink-muted">
                  New to TechMtaani?{' '}
                  <button type="button" className="font-semibold text-brand-blue hover:underline" onClick={() => setMode('sign-up')}>Create an account</button>
                </span>
              </>
            )}
            {mode !== 'sign-in' && (
              <button type="button" className="font-semibold text-brand-blue hover:underline" onClick={() => setMode('sign-in')}>Back to sign in</button>
            )}
          </div>
        </div>
        <button type="button" onClick={() => navigate('/')} className="mx-auto mt-5 block text-sm text-white/70 hover:text-white">
          Continue browsing without an account
        </button>
      </div>
    </div>
  );
}
