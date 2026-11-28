import { Briefcase } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/ui/PageHeader';
import { ComingSoon } from '../../components/ui/ComingSoon';
import { useAuth } from '../auth/AuthProvider';

export function BusinessHubPage() {
  const { user } = useAuth();
  return (
    <div className="space-y-5">
      <PageHeader icon={Briefcase} title="Business Hub" subtitle="Give your technology business a home on TechMtaani.">
        {!user && (
          <Link to="/sign-in" state={{ from: '/business' }} className="btn-accent">
            Sign in to get started
          </Link>
        )}
      </PageHeader>
      <ComingSoon phase="Phase 3">Business registration, verification, listings, enquiry management and dashboards are built here.</ComingSoon>
    </div>
  );
}
