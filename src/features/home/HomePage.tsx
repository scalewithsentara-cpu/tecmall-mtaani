import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, ShoppingBag, Store } from 'lucide-react';
import { Reveal } from '../../components/ui/Reveal';
import { AboutSection } from './AboutSection';
import { AskDoors } from '../diagnostics/AskDoors';
import { STRINGS } from '../diagnostics/i18n';
import { AskBox } from './AskBox';
import { NewShops } from './NewShops';
import { BnakPartnerStrip } from '../partners/Bnak';

export function HomePage() {
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-brand-navy px-6 py-10 text-white sm:px-10 sm:py-14">
        {/* Fine rings in one corner: quiet texture instead of blurry glows. */}
        <div
          className="pointer-events-none absolute -bottom-16 -right-16 h-56 w-56 rounded-full border border-white/10 shadow-[0_0_0_28px_rgb(255_255_255/0.03),0_0_0_56px_rgb(255_255_255/0.02)] sm:h-80 sm:w-80"
          aria-hidden="true"
        />
        <div className="relative max-w-xl">
          <p className="text-sm font-semibold text-brand-yellow sm:text-base">Fix faster. Buy smarter. Sell easier.</p>
          <h1 className="mt-2 text-balance text-3xl font-bold leading-[1.1] tracking-tight sm:text-5xl">Ask anything about your gadget</h1>
          <p className="mt-3 text-white/75 sm:text-lg">Is it healthy? What does that message mean? Is it worth buying? Get a clear answer, and a fundi or shop nearby when you need one.</p>
          <AskBox />
        </div>
      </section>

      {/* The homepage is in English; the question pages have their own language switch. */}
      <AskDoors t={STRINGS['en-KE']} />

      <BnakPartnerStrip />

      <Reveal as="section" className="grid gap-3 sm:grid-cols-2">
        <h2 className="sr-only">Explore TechMtaani</h2>
        <Link to="/nearby" className="tap flex items-end justify-between gap-3 rounded-2xl bg-brand-yellow p-5 text-brand-navy">
          <span>
            <span className="block text-sm font-medium text-brand-navy/70">Near you</span>
            <span className="mt-1 block text-lg font-bold">Find a trusted fundi</span>
          </span>
          <MapPin className="h-6 w-6 shrink-0" aria-hidden="true" />
        </Link>
        <Link to="/marketplace" className="tap flex items-end justify-between gap-3 rounded-2xl border border-brand-navy/10 bg-surface-raised p-5 hover:border-brand-blue/40">
          <span>
            <span className="block text-sm font-medium text-ink-muted">Phones and more</span>
            <span className="mt-1 block text-lg font-bold">Marketplace</span>
          </span>
          <ShoppingBag className="h-6 w-6 shrink-0 text-brand-blue" aria-hidden="true" />
        </Link>
      </Reveal>

      <Reveal>
        <Link to="/business?start=sell" className="tap flex items-center justify-between gap-4 rounded-2xl bg-brand-navy p-5 text-white">
          <span className="flex items-center gap-3">
            <Store className="h-6 w-6 shrink-0 text-brand-yellow" aria-hidden="true" />
            <span>
              <span className="block text-sm font-medium text-brand-yellow">Snap it. List it. Sell it.</span>
              <span className="mt-0.5 block text-lg font-bold">Got gadgets to sell? Start selling free</span>
            </span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
        </Link>
      </Reveal>

      <NewShops />

      <AboutSection />
    </div>
  );
}
