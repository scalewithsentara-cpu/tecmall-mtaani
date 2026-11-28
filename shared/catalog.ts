/**
 * Marketplace and Nearby Services constants shared by the app and the server.
 * Pure data only. Category ids match `categories` documents (data-model.md 3.10).
 */
import { SERVICE_CATEGORIES, type ServiceCategoryId } from './diagnostics.js';

export const PRODUCT_CATEGORIES = [
  { id: 'phones', name: 'Phones' },
  { id: 'laptops', name: 'Laptops' },
  { id: 'tablets', name: 'Tablets' },
  { id: 'tvs', name: 'TVs' },
  { id: 'audio', name: 'Audio' },
  { id: 'wearables', name: 'Wearables' },
  { id: 'gaming', name: 'Gaming' },
  { id: 'networking', name: 'Wi-Fi & networking' },
  { id: 'printers', name: 'Printers' },
  { id: 'power', name: 'Power & solar' },
  { id: 'accessories', name: 'Accessories' },
] as const;
export type ProductCategoryId = (typeof PRODUCT_CATEGORIES)[number]['id'];

export const SERVICE_CATEGORY_NAMES: Record<ServiceCategoryId, string> = {
  'phone-screen-repair': 'Phone screen repair',
  'phone-repair': 'Phone repair',
  'battery-replacement': 'Battery replacement',
  'charging-port-repair': 'Charging port repair',
  'water-damage-repair': 'Water damage repair',
  'laptop-repair': 'Laptop repair',
  'computer-repair': 'Computer repair',
  'software-support': 'Software support',
  'data-recovery': 'Data recovery',
  'networking-internet': 'Wi-Fi and internet',
  'tv-electronics-repair': 'TV and electronics repair',
  'console-repair': 'Console repair',
  'printer-repair': 'Printer repair',
};
export { SERVICE_CATEGORIES };

/** TechMtaani's own seller profile (sellers/{id}); listings it sells use this ownerUid. */
export const TECHMALL_SELLER_ID = 'techmall';

/** Brands a repair shop can say it works on (providers.brands). Popular in Kenya first. */
export const DEVICE_BRANDS = [
  'Samsung', 'Tecno', 'Infinix', 'itel', 'Apple', 'Xiaomi', 'Oppo', 'Vivo', 'Nokia', 'Huawei', 'Realme', 'Google Pixel',
  'HP', 'Dell', 'Lenovo', 'Acer', 'ASUS', 'Toshiba', 'MacBook', 'Hisense', 'LG', 'Sony', 'TCL', 'Vitron', 'PlayStation', 'Xbox', 'Canon', 'Epson',
] as const;

export type Condition = 'new' | 'refurbished' | 'used';
export type Availability = 'in_stock' | 'limited' | 'out_of_stock' | 'on_order';
export type ServiceMode = 'walk_in' | 'home_visit' | 'remote';

export function formatKes(amount: number): string {
  return `KES ${Math.round(amount).toLocaleString('en-KE')}`;
}

export const PRODUCT_CATEGORY_NAMES = Object.fromEntries(PRODUCT_CATEGORIES.map((c) => [c.id, c.name])) as Record<ProductCategoryId, string>;
