import { LogOut, UserRound } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../auth/AuthProvider';

export function AccountPage() {
  const { user, role, signOut } = useAuth();
  if (!user) return null;

  return (
    <div className="space-y-5">
      <PageHeader icon={UserRound} title={user.displayName || 'Your account'} subtitle={user.email ?? ''} />
      <div className="card space-y-3">
        <div className="flex justify-between text-sm">
          <span className="text-ink-muted">Account type</span>
          <span className="font-semibold capitalize">{role ?? 'user'}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-ink-muted">Email verified</span>
          <span className="font-semibold">{user.emailVerified ? 'Yes' : 'Not yet'}</span>
        </div>
      </div>
      <button type="button" className="btn-ghost w-full sm:w-auto" onClick={() => signOut()}>
        <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
      </button>
    </div>
  );
}
