import { ArrowRight, Briefcase, Store } from 'lucide-react';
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
      <Link to="/nearby/my-shop" className="card flex items-center gap-4 bg-brand-yellow ring-0 transition hover:brightness-95">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-navy text-white">
          <Store className="h-6 w-6" aria-hidden="true" />
        </span>
        <span className="flex-1">
          <span className="block font-bold text-brand-navy">Repair shop or technician? List your shop now</span>
          <span className="block text-sm text-brand-navy/75">Free. Customers nearby can call, WhatsApp or send you enquiries.</span>
        </span>
        <ArrowRight className="h-5 w-5 shrink-0 text-brand-navy" aria-hidden="true" />
      </Link>
      <ComingSoon phase="Phase 3">Registration for larger businesses with several staff, product sellers, verification and dashboards come next.</ComingSoon>
    </div>
  );
}
