import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export function PageHeader({ icon: Icon, title, subtitle, children }: { icon: LucideIcon; title: string; subtitle: string; children?: ReactNode }) {
  return (
    <header className="relative overflow-hidden rounded-3xl bg-brand-navy p-6 text-white sm:p-8">
      <div
        className="pointer-events-none absolute -bottom-14 -right-14 h-40 w-40 rounded-full border border-white/10 shadow-[0_0_0_24px_rgb(255_255_255/0.03)]"
        aria-hidden="true"
      />
      <div className="relative flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-blue">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mt-1 text-white/75">{subtitle}</p>
        </div>
      </div>
      {children && <div className="relative mt-5">{children}</div>}
    </header>
  );
}
