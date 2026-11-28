import { MapPin } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { ComingSoon } from '../../components/ui/ComingSoon';

export function NearbyPage() {
  return (
    <div className="space-y-5">
      <PageHeader icon={MapPin} title="Nearby Services" subtitle="Find verified technology professionals close to you." />
      <ComingSoon phase="Phase 2 · Priority 2">
        Service categories, location-based discovery with distances, provider profiles and enquiries are built here.
      </ComingSoon>
    </div>
  );
}
