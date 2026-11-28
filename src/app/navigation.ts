import { BookOpen, Briefcase, Home, MapPin, ShoppingBag, Stethoscope, type LucideIcon } from 'lucide-react';

export type NavItem = { to: string; label: string; short: string; icon: LucideIcon };

/**
 * Primary navigation (handoff brief, section 7): Home + four pillars.
 * Business Hub has its own entry point (businessNav) rather than a tab.
 * Order puts the two validation priorities (Diagnostics, Nearby) first.
 */
export const primaryNav: NavItem[] = [
  { to: '/', label: 'Home', short: 'Home', icon: Home },
  { to: '/diagnostics', label: 'Smart Diagnostics', short: 'Diagnose', icon: Stethoscope },
  { to: '/nearby', label: 'Nearby Services', short: 'Nearby', icon: MapPin },
  { to: '/marketplace', label: 'Marketplace', short: 'Market', icon: ShoppingBag },
  { to: '/intelligence', label: 'Technology Intelligence', short: 'Learn', icon: BookOpen },
];

export const businessNav: NavItem = { to: '/business', label: 'Business Hub', short: 'Business', icon: Briefcase };
