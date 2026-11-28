import { LifeBuoy } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { ComingSoon } from '../../components/ui/ComingSoon';

export function SupportPage() {
  return (
    <div className="space-y-5">
      <PageHeader icon={LifeBuoy} title="Support Center" subtitle="Help with your account, enquiries and using TechMtaani." />
      <ComingSoon phase="Later phase">Help articles and contact options will live here.</ComingSoon>
    </div>
  );
}
