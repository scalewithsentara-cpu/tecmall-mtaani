import { NavLink, useLocation } from 'react-router-dom';
import { primaryNav } from '../../app/navigation';

function activeIndex(pathname: string): number {
  return primaryNav.findIndex(({ to }) => (to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(to + '/')));
}

/** Mobile tab bar: thumb-reachable destinations. Hidden on large screens. */
export function BottomNav() {
  const active = activeIndex(useLocation().pathname);

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-brand-navy pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="relative mx-auto grid max-w-lg grid-cols-4">
        {/* The blue highlight glides to the tapped tab instead of jumping. */}
        <li
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-2.5 flex w-1/4 justify-center transition-[transform,opacity] duration-300 ease-[cubic-bezier(.3,.7,.2,1)]"
          style={{ transform: `translateX(${Math.max(active, 0) * 100}%)`, opacity: active < 0 ? 0 : 1 }}
        >
          <span className="h-8 w-12 rounded-full bg-brand-blue" />
        </li>
        {primaryNav.map(({ to, short, icon: Icon }) => (
          <li key={to} className="relative">
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors duration-300 ${isActive ? 'text-brand-yellow' : 'text-white/70 hover:text-white'}`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={`grid h-8 w-12 place-items-center rounded-full transition-colors duration-300 ${isActive ? 'text-white' : ''}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  {short}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
