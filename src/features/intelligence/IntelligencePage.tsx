import { BookOpen } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { ComingSoon } from '../../components/ui/ComingSoon';

export function IntelligencePage() {
  return (
    <div className="space-y-5">
      <PageHeader icon={BookOpen} title="Technology Intelligence" subtitle="Guides, tutorials and updates to help you understand your tech." />
      <ComingSoon phase="Phase 3">Searchable articles, guides and troubleshooting resources are built here.</ComingSoon>
    </div>
  );
}
