import { Home, MapPin, MessageCircleQuestionMark, ShoppingBag, Store, type LucideIcon } from 'lucide-react';

export type NavItem = { to: string; label: string; short: string; icon: LucideIcon };

/**
 * Primary navigation (handoff brief, section 7): Home + the three live pillars.
 * Business Hub has its own entry point (businessNav) rather than a tab.
 * Order puts the two validation priorities (Diagnostics, Nearby) first.
 */
export const primaryNav: NavItem[] = [
  { to: '/', label: 'Home', short: 'Home', icon: Home },
  { to: '/diagnostics', label: 'Ask', short: 'Ask', icon: MessageCircleQuestionMark },
  { to: '/nearby', label: 'Nearby Services', short: 'Nearby', icon: MapPin },
  { to: '/marketplace', label: 'Marketplace', short: 'Market', icon: ShoppingBag },
];

export const businessNav: NavItem = { to: '/business', label: 'Start selling', short: 'Start selling', icon: Store };
