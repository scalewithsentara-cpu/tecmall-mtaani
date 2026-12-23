import { Link } from 'react-router-dom';
import { ChevronRight, HeartPulse, Inbox, LogOut, ShieldCheck, Store, UserRound } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../auth/AuthProvider';
import { MyShopsAndDevices } from '../customers/MyShopsAndDevices';

export function AccountPage() {
  const { user, roles, status, signOut, hasRole } = useAuth();
  if (!user) return null;

  return (
    <div className="space-y-5">
      <PageHeader icon={UserRound} title={user.displayName || 'Your account'} subtitle={user.email ?? ''} />
      <div className="card space-y-3">
        <div className="flex justify-between text-sm">
          <span className="text-ink-muted">Account type</span>
          <span className="font-semibold capitalize">{user.isAnonymous ? 'Guest' : roles.join(', ')}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-ink-muted">Status</span>
          <span className={`font-semibold capitalize ${status === 'suspended' ? 'text-red-600' : ''}`}>{status ?? '…'}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-ink-muted">Email verified</span>
          <span className="font-semibold">{user.emailVerified ? 'Yes' : 'Not yet'}</span>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Link to="/business" className="card tap flex items-center gap-3 p-4 hover:ring-brand-blue/40">
          <Store className="h-5 w-5 text-brand-blue" aria-hidden="true" />
          <span className="flex-1 font-semibold">{hasRole('provider') || hasRole('seller') ? 'My business' : 'List your business'}</span>
          <ChevronRight className="h-5 w-5 text-ink-muted" aria-hidden="true" />
        </Link>
        <Link to="/enquiries" className="card tap flex items-center gap-3 p-4 hover:ring-brand-blue/40">
          <Inbox className="h-5 w-5 text-brand-blue" aria-hidden="true" />
          <span className="flex-1 font-semibold">Enquiries</span>
          <ChevronRight className="h-5 w-5 text-ink-muted" aria-hidden="true" />
        </Link>
        <Link to="/gadgets" className="card tap flex items-center gap-3 p-4 hover:ring-brand-blue/40">
          <HeartPulse className="h-5 w-5 text-brand-blue" aria-hidden="true" />
          <span className="flex-1 font-semibold">My gadgets</span>
          <ChevronRight className="h-5 w-5 text-ink-muted" aria-hidden="true" />
        </Link>
        {hasRole('admin') && (
          <Link to="/admin" className="card tap flex items-center gap-3 p-4 hover:ring-brand-blue/40">
            <ShieldCheck className="h-5 w-5 text-brand-blue" aria-hidden="true" />
            <span className="flex-1 font-semibold">Admin: businesses and people</span>
            <ChevronRight className="h-5 w-5 text-ink-muted" aria-hidden="true" />
          </Link>
        )}
      </div>
      {!user.isAnonymous && <MyShopsAndDevices uid={user.uid} />}
      <button type="button" className="btn-ghost w-full sm:w-auto" onClick={() => signOut()}>
        <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
      </button>
    </div>
  );
}
