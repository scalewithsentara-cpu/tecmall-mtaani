import { Stethoscope } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { ComingSoon } from '../../components/ui/ComingSoon';

export function DiagnosticsPage() {
  return (
    <div className="space-y-5">
      <PageHeader icon={Stethoscope} title="Smart Diagnostics" subtitle="Describe the problem or upload a photo. We'll suggest likely causes and next steps." />
      <ComingSoon phase="Phase 2 · Priority 1">
        Device selection, text and image submission, and AI-guided results are built here next. Results will always say how confident
        they are and when to see a professional.
      </ComingSoon>
    </div>
  );
}
