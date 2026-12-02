import {
  BatteryCharging,
  Cable,
  Gamepad2,
  Headphones,
  Laptop,
  Package,
  Printer,
  Router,
  Smartphone,
  Tablet,
  Tv,
  Watch,
  type LucideIcon,
} from 'lucide-react';
import type { Availability, Condition } from '../../../shared/catalog';
import { formatKes } from '../../../shared/catalog';
import type { Listing } from './data';

export const categoryIcons: Record<string, LucideIcon> = {
  phones: Smartphone,
  laptops: Laptop,
  tablets: Tablet,
  tvs: Tv,
  audio: Headphones,
  wearables: Watch,
  gaming: Gamepad2,
  networking: Router,
  printers: Printer,
  power: BatteryCharging,
  accessories: Cable,
};

export function CategoryIcon({ id, className }: { id: string; className?: string }) {
  const Icon = categoryIcons[id] ?? Package;
  return <Icon className={className} aria-hidden="true" />;
}

const availabilityText: Record<Availability, [string, string]> = {
  in_stock: ['In stock', 'bg-emerald-50 text-emerald-700'],
  limited: ['Few left', 'bg-amber-50 text-amber-700'],
  on_order: ['On order', 'bg-brand-blue-50 text-brand-blue'],
  out_of_stock: ['Out of stock', 'bg-slate-100 text-slate-500'],
};

export function AvailabilityBadge({ value }: { value: Availability }) {
  const [label, cls] = availabilityText[value] ?? availabilityText.in_stock;
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{label}</span>;
}

export const conditionText: Record<Condition, string> = { new: 'New', refurbished: 'Refurbished', used: 'Used' };

export function priceText(price: Listing['price']): string {
  return price.priceOnRequest || price.amount == null ? 'Price on request' : formatKes(price.amount);
}
