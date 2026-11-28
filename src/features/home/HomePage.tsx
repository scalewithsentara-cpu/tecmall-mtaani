import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { primaryNav, businessNav } from '../../app/navigation';

const blurbs: Record<string, string> = {
  '/diagnostics': 'Describe a gadget problem or upload a photo and get guided next steps.',
  '/nearby': 'Find verified repair and tech professionals close to you.',
  '/marketplace': 'Discover gadgets and electronics from trusted sellers.',
  '/intelligence': 'Guides, tutorials and updates to understand your tech.',
};

export function HomePage() {
  const pillars = primaryNav.filter((n) => n.to !== '/');

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-brand-navy px-6 py-10 text-white sm:px-10 sm:py-14">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-brand-blue/50 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-20 left-10 h-48 w-48 rounded-full bg-brand-yellow/20 blur-3xl" aria-hidden="true" />
        <div className="relative max-w-xl">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-yellow">The Technology Destination</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-5xl">What's wrong with your gadget?</h1>
          <p className="mt-3 text-white/75 sm:text-lg">Diagnose it, find someone nearby to fix it, or discover something new.</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link to="/diagnostics" className="btn-accent">
              Start a diagnosis <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/nearby" className="btn-ghost border-white/20 bg-white/5 text-white hover:border-white hover:text-white">
              <Search className="h-4 w-4" aria-hidden="true" /> Find a professional
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="pillars" className="space-y-3">
        <h2 id="pillars" className="text-lg font-bold">Explore TechMtaani</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {pillars.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className="card group flex items-start gap-4 transition hover:-translate-y-0.5 hover:ring-brand-blue/40">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-blue-50 text-brand-blue transition group-hover:bg-brand-blue group-hover:text-white">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <span>
                <span className="block font-semibold">{label}</span>
                <span className="mt-0.5 block text-sm text-ink-muted">{blurbs[to]}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <Link to={businessNav.to} className="card flex items-center justify-between gap-4 bg-brand-yellow ring-0 transition hover:brightness-95">
        <span>
          <span className="block font-bold text-brand-navy">Run a tech business?</span>
          <span className="block text-sm text-brand-navy/75">List your services and products in the Business Hub.</span>
        </span>
        <ArrowRight className="h-5 w-5 shrink-0 text-brand-navy" aria-hidden="true" />
      </Link>
    </div>
  );
}
