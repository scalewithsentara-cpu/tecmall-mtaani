import { ShoppingBag } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { ComingSoon } from '../../components/ui/ComingSoon';

export function MarketplacePage() {
  return (
    <div className="space-y-5">
      <PageHeader icon={ShoppingBag} title="Marketplace" subtitle="Discover gadgets and electronics from trusted sellers." />
      <ComingSoon phase="Phase 3">Catalogues, categories, brands, search and product enquiries are built here.</ComingSoon>
    </div>
  );
}
