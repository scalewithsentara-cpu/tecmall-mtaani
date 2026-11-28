import { useAuth } from '../../features/auth/AuthProvider';

/** Shown in development when Firebase env vars are missing, so the shell still runs. */
export function SetupNotice() {
  const { configured } = useAuth();
  if (configured) return null;
  return (
    <div className="bg-brand-yellow px-4 py-2 text-center text-sm font-medium text-brand-navy">
      Firebase is not configured yet. Copy <code className="font-mono">.env.example</code> to{' '}
      <code className="font-mono">.env.local</code> and add your web app config to enable sign-in.
    </div>
  );
}
