import { Link } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { AboutSection } from './AboutSection';
import { AskDoors } from '../diagnostics/AskDoors';
import { STRINGS } from '../diagnostics/i18n';
import { HomeGadgets } from '../gadgets/HomeGadgets';
import { AskBox } from './AskBox';
import { NewShops } from './NewShops';
import { BnakPartnerStrip } from '../partners/Bnak';

export function HomePage() {
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-brand-yellow text-brand-navy lg:grid lg:grid-cols-[1.15fr_1fr]">
        <div className="px-6 pt-8 sm:px-10 lg:py-14 lg:pr-0">
          <h1 className="text-balance text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl xl:text-6xl">Ask anything about your gadget</h1>
          <p className="mt-3 max-w-md text-lg leading-snug">Is it healthy? What does that message mean? Is it worth buying? Get a clear answer, free.</p>
          <AskBox />
          <p className="mt-4 hidden font-semibold lg:block">Fix faster. Buy smarter. Sell easier.</p>
        </div>
        <div className="relative mx-auto mt-5 h-72 max-w-sm sm:h-96 lg:mx-0 lg:mt-0 lg:h-auto lg:min-h-[27rem] lg:max-w-none">
          <img
            src="/photos/hero-woman.webp"
            alt="A smiling woman in a green print dress pointing at her phone"
            width={800}
            height={797}
            fetchPriority="high"
            className="absolute left-1/2 top-0 w-80 max-w-none -translate-x-1/2 sm:w-96 lg:bottom-0 lg:left-auto lg:right-4 lg:top-auto lg:h-[96%] lg:w-auto lg:translate-x-0"
          />
          {/* An example of the kind of answer people get. */}
          <div className="absolute bottom-5 left-4 rounded-2xl bg-white px-4 py-3 shadow-[0_6px_20px_rgb(16_35_74/0.18)] lg:bottom-10 lg:left-0">
            <p className="text-sm text-ink-muted">Battery health 76%</p>
            <p className="flex items-center gap-1.5 font-bold">
              <Eye className="h-4 w-4 text-amber-600" aria-hidden="true" /> Worn, still safe to use
            </p>
          </div>
        </div>
      </section>

      {/* The homepage is in English; the question pages have their own language switch. */}
      <AskDoors t={STRINGS['en-KE']} />

      <HomeGadgets />

      <BnakPartnerStrip />

      <section className="grid gap-3 md:grid-cols-2 md:gap-5" aria-label="Fix it or buy another">
        <PhotoLink to="/nearby" photo="/photos/fundi.webp" title="Find a trusted fundi" text="Repair shops near you, with prices and reviews" />
        <PhotoLink to="/marketplace" photo="/photos/headphones.webp" title="Shop the Marketplace" text="Phones, laptops and accessories" />
      </section>

      <Link to="/business?start=sell" className="tap grid overflow-hidden rounded-3xl bg-brand-blue text-white sm:grid-cols-2">
        <span className="flex flex-col items-start justify-center p-6 sm:p-10">
          <span className="text-2xl font-bold leading-tight tracking-tight sm:text-4xl">Got gadgets to sell?</span>
          <span className="mt-2 text-white/85 sm:text-lg">Snap it. List it. Sell it.</span>
          <span className="btn-accent mt-5">Start selling free</span>
        </span>
        <img src="/photos/happy-couple.webp" alt="" loading="lazy" width={960} height={640} className="aspect-[3/2] h-full w-full object-cover" />
      </Link>

      <NewShops />

      <AboutSection />
    </div>
  );
}

function PhotoLink({ to, photo, title, text }: { to: string; photo: string; title: string; text: string }) {
  return (
    <Link to={to} className="tap relative block overflow-hidden rounded-3xl bg-brand-navy text-white">
      <img src={photo} alt="" loading="lazy" width={960} height={720} className="aspect-[4/3] w-full md:aspect-[16/10] object-cover" />
      {/* Darkens only the bottom, so the words stay readable on any photo. */}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-brand-navy via-brand-navy/80 to-transparent px-5 pb-5 pt-16">
        <span className="block text-2xl font-bold leading-tight tracking-tight">{title}</span>
        <span className="mt-0.5 block text-white/85">{text}</span>
      </span>
    </Link>
  );
}
