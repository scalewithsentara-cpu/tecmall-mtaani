import { Link, NavLink, useLocation } from 'react-router-dom';
import { Inbox, LifeBuoy, UserRound } from 'lucide-react';
import { Logo } from '../ui/Logo';
import { businessNav, primaryNav } from '../../app/navigation';
import { useAuth } from '../../features/auth/AuthProvider';
import { useEnquiries } from '../../features/enquiries/data';
import { TECHMALL_SELLER_ID } from '../../../shared/catalog';

export function TopBar() {
  const { user, hasRole } = useAuth();
  const location = useLocation();
  const received = useEnquiries(hasRole('provider') || hasRole('seller') ? user?.uid : undefined, 'received');
  const store = useEnquiries(hasRole('admin') ? TECHMALL_SELLER_ID : undefined, 'received');
  const fresh = [...(received ?? []), ...(store ?? [])].filter((e) => e.status === 'open').length;
  const BusinessIcon = businessNav.icon;

  return (
    <header className="sticky top-0 z-30 bg-brand-navy/95 pt-[env(safe-area-inset-top)] text-white backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Logo tone="light" />

        {/* Desktop: pillars sit in the top bar. Mobile uses the bottom tab bar. */}
        <nav aria-label="Primary" className="ml-6 hidden items-center gap-1 lg:flex">
          {primaryNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-white/10 text-brand-yellow' : 'text-white/80 hover:text-white'}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <Link to="/support" className="hidden rounded-lg p-2 text-white/80 hover:text-white sm:inline-flex" aria-label="Support Center">
            <LifeBuoy className="h-5 w-5" />
          </Link>
          {user && (
            <Link to="/enquiries" className="relative inline-flex rounded-lg p-2 text-white/80 hover:text-white" aria-label={fresh ? `Enquiries, ${fresh} new` : 'Enquiries'}>
              <Inbox className="h-5 w-5" />
              {fresh > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand-yellow px-1 text-[11px] font-bold text-brand-navy">
                  {fresh > 9 ? '9+' : fresh}
                </span>
              )}
            </Link>
          )}
          <Link
            to={businessNav.to}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-brand-yellow px-2.5 py-2 text-sm sm:px-3 font-semibold text-brand-navy transition hover:bg-brand-yellow-600"
          >
            <BusinessIcon className="hidden h-4 w-4 min-[380px]:block" aria-hidden="true" />
            <span className="hidden sm:inline">{businessNav.label}</span>
            <span className="sm:hidden">{businessNav.short}</span>
          </Link>
          {user && !user.isAnonymous ? (
            <Link to="/account" className="grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-brand-blue" aria-label="Your account">
              {user.photoURL ? (
                <img src={user.photoURL} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <span className="text-sm font-bold">{(user.displayName || user.email || '?').charAt(0).toUpperCase()}</span>
              )}
            </Link>
          ) : (
            <Link
              to="/sign-in"
              state={{ from: location.pathname }}
              aria-label="Sign in"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 text-sm font-semibold text-white hover:bg-white/10 sm:px-3"
            >
              <UserRound className="h-5 w-5 min-[420px]:h-4 min-[420px]:w-4" aria-hidden="true" />
              {/* Narrow phones: icon only when the inbox is also showing, so the bar never runs off the screen. */}
              <span className={user ? 'hidden min-[420px]:inline' : ''}>Sign in</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
