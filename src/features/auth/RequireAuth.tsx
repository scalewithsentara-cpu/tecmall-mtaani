import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import type { Role } from './roles';
import { Spinner } from '../../components/ui/Spinner';

/**
 * Route guard for signed-in areas. `roles` lets in anyone holding at least one
 * of the listed roles on an active account. UI only; rules enforce for real.
 * Guests (anonymous sign-in) are sent to sign in unless `allowGuest` is set.
 */
export function RequireAuth({ children, roles, allowGuest = false }: { children: ReactNode; roles?: Role[]; allowGuest?: boolean }) {
  const { user, hasRole, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner label="Checking your session" />;
  if (!user || (user.isAnonymous && !allowGuest)) return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />;
  if (roles && !roles.some(hasRole)) return <Navigate to="/" replace />;
  return <>{children}</>;
}
