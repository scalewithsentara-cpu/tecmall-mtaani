import type { ServiceCategoryId } from '../../shared/diagnostics.js';
import type { Availability, Condition, ProductCategoryId, ServiceMode } from '../../shared/catalog.js';

/**
 * Sample content so the pilot does not look empty. Every document written from here
 * carries `seed: true` so it can be found and removed before production.
 *
 * Products: TechMtaani's own stock. Prices are typical Kenyan retail prices in KES,
 * checked against Kenyan price lists (priceinkenya.com, dealfit.co.ke,
 * citygadgetskenya.co.ke, kenyaprice.com) in November 2026, otherwise estimated.
 * Guess: they are a guide, not live prices.
 *
 * Providers: made-up businesses (no real phone numbers or addresses), placed in
 * real neighbourhoods so distances work. The app labels them "Sample listing".
 */

export type SeedListing = {
  id: string;
  title: string;
  categoryId: ProductCategoryId;
  brand: string;
  model: string;
  condition: Condition;
  price: number;
  availability: Availability;
  specs: Record<string, string>;
  description: string;
};

const p = (
  id: string,
  categoryId: ProductCategoryId,
  brand: string,
  model: string,
  price: number,
  specs: Record<string, string>,
  description: string,
  extra: { condition?: Condition; availability?: Availability; title?: string } = {},
): SeedListing => ({
  id,
  title: extra.title ?? `${brand} ${model}`,
  categoryId,
  brand,
  model,
  condition: extra.condition ?? 'new',
  price,
  availability: extra.availability ?? 'in_stock',
  specs,
  description,
});

export const SEED_LISTINGS: SeedListing[] = [
  // Phones
  p('itel-a06', 'phones', 'itel', 'A06', 9_499, { storage: '64 GB', ram: '4 GB', battery: '5000 mAh', network: '4G' }, 'A dependable first smartphone with a big battery for calls, WhatsApp and M-Pesa.'),
  p('samsung-galaxy-a07', 'phones', 'Samsung', 'Galaxy A07', 16_500, { storage: '64 GB', ram: '4 GB', display: '6.7" 90 Hz', battery: '5000 mAh' }, 'Samsung reliability at an entry price, with long software support.'),
  p('tecno-spark-40', 'phones', 'Tecno', 'Spark 40', 16_000, { storage: '128 GB', ram: '4 GB', battery: '5200 mAh', charging: '45 W' }, 'Popular all-rounder with fast charging and a large screen.'),
  p('infinix-hot-70', 'phones', 'Infinix', 'Hot 70', 18_500, { storage: '128 GB', ram: '8 GB', display: '6.78" 120 Hz', battery: '5000 mAh' }, 'Smooth 120 Hz display and plenty of storage for the price.'),
  p('samsung-galaxy-a17', 'phones', 'Samsung', 'Galaxy A17', 23_000, { storage: '128 GB', ram: '4 GB', camera: '50 MP', battery: '5000 mAh' }, 'Best-selling Samsung mid-ranger with a sharp 50 MP camera.'),
  p('xiaomi-redmi-note-14', 'phones', 'Xiaomi', 'Redmi Note 14', 24_000, { storage: '256 GB', ram: '8 GB', display: '6.67" AMOLED', camera: '108 MP' }, 'AMOLED screen and big storage, great value for photos and video.'),
  p('samsung-galaxy-a27', 'phones', 'Samsung', 'Galaxy A27 5G', 32_500, { storage: '128 GB', ram: '6 GB', network: '5G', battery: '5000 mAh' }, '5G-ready Samsung with a bright Super AMOLED display.'),
  p('tecno-camon-50', 'phones', 'Tecno', 'Camon 50', 34_000, { storage: '256 GB', ram: '8 GB', camera: '50 MP', display: 'AMOLED' }, 'Camera-focused phone that shines in portraits and low light.'),
  p('samsung-galaxy-a37', 'phones', 'Samsung', 'Galaxy A37', 38_000, { storage: '128 GB', ram: '6 GB', protection: 'IP67', network: '5G' }, 'Water and dust resistant, with Samsung updates for years.'),
  p('samsung-galaxy-a56', 'phones', 'Samsung', 'Galaxy A56', 41_500, { storage: '128 GB', ram: '8 GB', protection: 'IP67', charging: '45 W' }, 'Premium mid-range build with fast charging and a great camera.'),
  p('apple-iphone-16e', 'phones', 'Apple', 'iPhone 16e', 67_500, { storage: '128 GB', chip: 'A18', display: '6.1"', 'face id': 'Yes' }, 'The most affordable current iPhone, with the latest Apple chip.'),
  p('apple-iphone-17-pro-max', 'phones', 'Apple', 'iPhone 17 Pro Max', 169_500, { storage: '256 GB', display: '6.9"', camera: '48 MP triple', battery: 'All-day' }, "Apple's flagship with the biggest screen and best cameras.", { availability: 'limited' }),
  p('nokia-105', 'phones', 'Nokia', '105 (2023)', 2_600, { type: 'Feature phone', sim: 'Dual SIM', battery: 'Up to 12 days standby', radio: 'FM' }, 'Tough basic phone with a battery that lasts for days.'),
  p('samsung-galaxy-a16-refurb', 'phones', 'Samsung', 'Galaxy A16', 16_000, { storage: '128 GB', ram: '4 GB', grade: 'A (like new)', warranty: '3 months' }, 'Checked, cleaned and graded by our technicians.', { condition: 'refurbished', title: 'Samsung Galaxy A16 (Refurbished)' }),

  // Laptops
  p('hp-elitebook-840-g6-refurb', 'laptops', 'HP', 'EliteBook 840 G6', 38_000, { cpu: 'Intel Core i5 8th gen', ram: '8 GB', storage: '256 GB SSD', display: '14" FHD' }, 'Business-grade refurbished laptop, popular with students and offices.', { condition: 'refurbished', title: 'HP EliteBook 840 G6 (Refurbished)' }),
  p('dell-latitude-5420-refurb', 'laptops', 'Dell', 'Latitude 5420', 46_000, { cpu: 'Intel Core i5 11th gen', ram: '16 GB', storage: '256 GB SSD', display: '14" FHD' }, 'Solid refurbished workhorse with 16 GB of memory.', { condition: 'refurbished', title: 'Dell Latitude 5420 (Refurbished)' }),
  p('asus-vivobook-15', 'laptops', 'ASUS', 'Vivobook 15', 55_000, { cpu: 'Intel Core i3 13th gen', ram: '8 GB', storage: '512 GB SSD', display: '15.6" FHD' }, 'Everyday laptop for school, browsing and office work.'),
  p('hp-250-g10', 'laptops', 'HP', '250 G10', 72_000, { cpu: 'Intel Core i5 13th gen', ram: '8 GB', storage: '512 GB SSD', display: '15.6" FHD' }, 'Reliable new HP for work, with a full-size keyboard.'),
  p('lenovo-ideapad-slim-3', 'laptops', 'Lenovo', 'IdeaPad Slim 3', 76_000, { cpu: 'AMD Ryzen 5', ram: '16 GB', storage: '512 GB SSD', display: '15.6" FHD' }, 'Slim and light with plenty of power for multitasking.'),
  p('apple-macbook-air-13-m4', 'laptops', 'Apple', 'MacBook Air 13" (M4)', 150_000, { chip: 'Apple M4', ram: '16 GB', storage: '256 GB SSD', battery: 'Up to 18 hours' }, 'Silent, all-day battery laptop for creatives and professionals.', { availability: 'limited' }),

  // Tablets
  p('samsung-galaxy-tab-a9', 'tablets', 'Samsung', 'Galaxy Tab A9', 20_000, { display: '8.7"', storage: '64 GB', ram: '4 GB', network: 'Wi-Fi' }, 'Compact family tablet for videos, reading and school apps.'),
  p('lenovo-tab-m11', 'tablets', 'Lenovo', 'Tab M11', 30_000, { display: '11"', storage: '128 GB', ram: '4 GB', extras: 'Pen included' }, 'Big screen tablet with a pen for notes and learning.'),
  p('apple-ipad-11', 'tablets', 'Apple', 'iPad (11-inch, A16)', 62_000, { display: '11" Liquid Retina', storage: '128 GB', chip: 'A16', network: 'Wi-Fi' }, 'The everyday iPad, fast and long-lasting.'),

  // TVs
  p('hisense-32-hd', 'tvs', 'Hisense', '32" HD Digital TV', 19_999, { size: '32"', resolution: 'HD', tuner: 'Free-to-air digital', ports: '2x HDMI, USB' }, 'Affordable digital TV for bedrooms and small sitting rooms.'),
  p('vitron-43-smart', 'tvs', 'Vitron', '43" Smart Android TV', 28_500, { size: '43"', resolution: 'Full HD', os: 'Android TV', wifi: 'Yes' }, 'Budget smart TV with YouTube and Netflix built in.'),
  p('hisense-43-led', 'tvs', 'Hisense', '43" Digital LED TV', 46_900, { size: '43"', resolution: 'Full HD', tuner: 'Free-to-air digital', ports: '2x HDMI, USB' }, 'Bright, reliable mid-size TV from a trusted brand.'),
  p('hisense-55-4k-smart', 'tvs', 'Hisense', '55" 4K Smart TV', 68_999, { size: '55"', resolution: '4K UHD', os: 'VIDAA Smart', hdr: 'HDR10' }, 'Big-screen 4K for movies and football.'),
  p('samsung-65-crystal-uhd', 'tvs', 'Samsung', '65" Crystal UHD 4K Smart TV', 110_000, { size: '65"', resolution: '4K UHD', os: 'Tizen', hdr: 'HDR10+' }, 'Cinema-size Samsung screen for the main living room.', { availability: 'on_order' }),

  // Audio
  p('oraimo-freepods-4', 'audio', 'oraimo', 'FreePods 4', 3_500, { type: 'True wireless earbuds', anc: 'Yes', battery: 'Up to 35 h with case' }, 'Best-selling earbuds with noise cancelling at a friendly price.'),
  p('jbl-flip-6', 'audio', 'JBL', 'Flip 6', 14_000, { type: 'Bluetooth speaker', protection: 'IP67', battery: 'Up to 12 h' }, 'Rugged, waterproof speaker with big sound.'),
  p('sony-wh-ch720n', 'audio', 'Sony', 'WH-CH720N', 15_500, { type: 'Over-ear headphones', anc: 'Yes', battery: 'Up to 35 h' }, 'Light, comfortable noise-cancelling headphones.'),
  p('apple-airpods-4', 'audio', 'Apple', 'AirPods 4', 22_000, { type: 'Wireless earbuds', chip: 'H2', charging: 'USB-C' }, 'Easy pairing and great sound for iPhone users.'),

  // Wearables
  p('xiaomi-redmi-watch-5-active', 'wearables', 'Xiaomi', 'Redmi Watch 5 Active', 5_500, { display: '2" LCD', battery: 'Up to 18 days', calls: 'Bluetooth calling' }, 'Big-screen fitness watch with a battery that lasts weeks.'),
  p('samsung-galaxy-watch-8', 'wearables', 'Samsung', 'Galaxy Watch8 (40mm)', 38_000, { display: 'AMOLED', health: 'Heart rate, sleep, ECG', compatibility: 'Android' }, 'Smart health tracking for Samsung and Android phones.'),
  p('apple-watch-series-11', 'wearables', 'Apple', 'Watch Series 11 (42mm)', 62_000, { display: 'Always-on Retina', health: 'Heart, sleep, ECG', compatibility: 'iPhone' }, 'The complete smartwatch for iPhone owners.', { availability: 'limited' }),

  // Gaming
  p('sony-ps5-slim-digital', 'gaming', 'Sony', 'PlayStation 5 Slim Digital Edition', 85_000, { storage: '1 TB SSD', disc: 'No (digital only)', controller: '1 DualSense' }, 'Current-gen PlayStation for downloaded games.'),
  p('sony-ps5-slim-disc', 'gaming', 'Sony', 'PlayStation 5 Slim Disc Edition', 93_500, { storage: '1 TB SSD', disc: 'Ultra HD Blu-ray', controller: '1 DualSense' }, 'Play discs and downloads; the most popular PS5.'),
  p('sony-ps5-standard-refurb', 'gaming', 'Sony', 'PlayStation 5 Standard Disc Edition', 65_000, { storage: '825 GB SSD', disc: 'Yes', warranty: '3 months' }, 'Tested and cleaned, the cheapest way into PS5.', { condition: 'refurbished', title: 'PlayStation 5 Standard (Refurbished)' }),
  p('sony-dualsense', 'gaming', 'Sony', 'DualSense Wireless Controller', 10_500, { compatibility: 'PS5', charging: 'USB-C' }, 'Extra controller for two-player FIFA nights.'),
  p('microsoft-xbox-series-s', 'gaming', 'Microsoft', 'Xbox Series S (512 GB)', 55_000, { storage: '512 GB SSD', disc: 'No (digital only)', resolution: 'Up to 1440p' }, 'Compact console, great with Game Pass.'),

  // Networking
  p('tenda-n301', 'networking', 'Tenda', 'N301 Wireless Router', 2_500, { speed: '300 Mbps', bands: '2.4 GHz', ports: '3x LAN' }, 'Simple router for small homes and shops.'),
  p('tp-link-archer-c6', 'networking', 'TP-Link', 'Archer C6 AC1200', 5_500, { speed: 'AC1200', bands: 'Dual band', ports: '4x Gigabit LAN' }, 'Fast dual-band Wi-Fi for fibre home internet.'),
  p('tp-link-deco-m4-2pack', 'networking', 'TP-Link', 'Deco M4 Mesh (2-pack)', 14_000, { coverage: 'Up to 260 m²', bands: 'Dual band', units: '2' }, 'Whole-home mesh Wi-Fi with no dead zones.'),

  // Printers
  p('hp-laserjet-m111w', 'printers', 'HP', 'LaserJet M111w', 20_000, { type: 'Mono laser', connectivity: 'Wi-Fi, USB', speed: '20 ppm' }, 'Compact wireless laser printer for documents.'),
  p('epson-ecotank-l3250', 'printers', 'Epson', 'EcoTank L3250', 28_000, { type: 'Ink tank, print/scan/copy', connectivity: 'Wi-Fi', colour: 'Yes' }, 'Very low cost per page, ideal for cyber cafés and schools.'),
  p('hp-smart-tank-515', 'printers', 'HP', 'Smart Tank 515', 30_000, { type: 'Ink tank, print/scan/copy', connectivity: 'Wi-Fi', colour: 'Yes' }, 'High-volume colour printing with refillable tanks.'),

  // Power
  p('oraimo-traveler-20000', 'power', 'oraimo', 'Traveler 20000mAh Power Bank', 2_800, { capacity: '20000 mAh', output: '22.5 W fast charging', ports: 'USB-C, 2x USB-A' }, 'Keeps phones going through blackouts and long journeys.'),
  p('ecoflow-river-2', 'power', 'EcoFlow', 'RIVER 2 Portable Power Station', 35_000, { capacity: '256 Wh', output: '300 W AC', solar: 'Up to 110 W input' }, 'Backup power for Wi-Fi, laptops and lights during outages.', { availability: 'on_order' }),
  p('mecer-650va-ups', 'power', 'Mecer', '650VA Line-Interactive UPS', 6_500, { capacity: '650 VA', outlets: '2', use: 'Desktop PC, router' }, 'Protects computers and routers from power cuts and surges.'),

  // Accessories
  p('generic-usb-c-cable', 'accessories', 'oraimo', 'USB-C to USB-C Cable (1 m)', 600, { length: '1 m', power: 'Up to 60 W' }, 'Durable braided cable for fast charging.'),
  p('sandisk-ultra-microsd-128', 'accessories', 'SanDisk', 'Ultra microSDXC 128 GB', 1_800, { capacity: '128 GB', speed: 'Up to 140 MB/s', class: 'A1, Class 10' }, 'Extra storage for phones, cameras and dashcams.'),
  p('samsung-25w-charger', 'accessories', 'Samsung', '25W USB-C Super Fast Charger', 2_500, { output: '25 W', port: 'USB-C', plug: 'UK 3-pin' }, 'Original fast charger for Samsung phones.'),
  p('anker-20w-charger', 'accessories', 'Anker', '20W USB-C Charger', 2_300, { output: '20 W', port: 'USB-C', compatibility: 'iPhone and Android' }, 'Fast, safe charging for iPhone and Android.'),
  p('tempered-glass-protector', 'accessories', 'TechMtaani', 'Tempered Glass Screen Protector', 500, { fit: 'Most popular models', fitting: 'Free fitting in store' }, 'Protect your screen before the first crack.'),
];

export type SeedService = { id: string; title: string; categoryId: ServiceCategoryId; priceFrom: number; turnaround: string; description: string };

export type SeedProvider = {
  id: string;
  displayName: string;
  headline: string;
  bio: string;
  serviceCategoryIds: ServiceCategoryId[];
  serviceModes: ServiceMode[];
  serviceRadiusKm: number;
  lat: number;
  lng: number;
  area: string;
  city: string;
  hours: Record<string, string>;
  services: SeedService[];
};

const weekdays = { mon: '08:00-18:00', tue: '08:00-18:00', wed: '08:00-18:00', thu: '08:00-18:00', fri: '08:00-18:00', sat: '09:00-16:00' };
const everyDay = { ...weekdays, sun: '10:00-15:00' };

const s = (id: string, categoryId: ServiceCategoryId, title: string, priceFrom: number, turnaround: string, description: string): SeedService => ({
  id,
  categoryId,
  title,
  priceFrom,
  turnaround,
  description,
});

export const SEED_PROVIDERS: SeedProvider[] = [
  {
    id: 'mtaani-phone-clinic', displayName: 'Mtaani Phone Clinic', headline: 'Screens, batteries and charging ports while you wait',
    bio: 'Walk-in phone repair for Tecno, Infinix, itel, Samsung and iPhone. Most screen jobs done in about an hour.',
    serviceCategoryIds: ['phone-screen-repair', 'battery-replacement', 'charging-port-repair', 'phone-repair'], serviceModes: ['walk_in'], serviceRadiusKm: 0,
    lat: -1.2841, lng: 36.8233, area: 'CBD', city: 'Nairobi', hours: everyDay,
    services: [
      s('mtaani-screen', 'phone-screen-repair', 'Phone screen replacement', 2_500, 'About 1 hour', 'Price depends on the model and screen quality.'),
      s('mtaani-port', 'charging-port-repair', 'Charging port repair', 800, 'Same day', 'Cleaning or replacing a loose or dead port.'),
    ],
  },
  {
    id: 'westlands-laptop-hub', displayName: 'Westlands Laptop Hub', headline: 'Laptop repairs, upgrades and data recovery',
    bio: 'Hinges, keyboards, screens, SSD upgrades and Windows or macOS problems. Free diagnosis.',
    serviceCategoryIds: ['laptop-repair', 'computer-repair', 'software-support', 'data-recovery'], serviceModes: ['walk_in', 'remote'], serviceRadiusKm: 0,
    lat: -1.2676, lng: 36.8108, area: 'Westlands', city: 'Nairobi', hours: weekdays,
    services: [
      s('westlands-service', 'laptop-repair', 'Laptop service and cleaning', 2_000, 'Same day', 'Dust cleaning and new thermal paste, so your laptop runs cooler.'),
      s('westlands-ssd', 'computer-repair', 'SSD upgrade (fitting only)', 1_500, '1 to 2 hours', 'We move your files to a faster drive.'),
      s('westlands-os', 'software-support', 'Windows reinstall with backup', 2_500, 'Same day', 'Backup, clean install and drivers.'),
    ],
  },
  {
    id: 'kilimani-gadget-care', displayName: 'Kilimani Gadget Care', headline: 'Phone and tablet repairs, with home visits',
    bio: 'We come to you in Kilimani, Lavington and Kileleshwa for screen and battery jobs.',
    serviceCategoryIds: ['phone-screen-repair', 'water-damage-repair', 'phone-repair', 'battery-replacement'], serviceModes: ['walk_in', 'home_visit'], serviceRadiusKm: 8,
    lat: -1.2906, lng: 36.784, area: 'Kilimani', city: 'Nairobi', hours: weekdays,
    services: [
      s('kilimani-water', 'water-damage-repair', 'Water damage treatment', 1_500, '1 to 2 days', 'Cleaning and drying of the board. The fee covers diagnosis.'),
      s('kilimani-battery', 'battery-replacement', 'Phone battery replacement', 1_800, 'About 1 hour', 'Original or high-grade batteries.'),
    ],
  },
  {
    id: 'thika-road-screen-masters', displayName: 'Thika Road Screen Masters', headline: 'Fast phone screens and batteries near TRM',
    bio: 'Quick, affordable phone screen and battery replacement with a 30-day warranty.',
    serviceCategoryIds: ['phone-screen-repair', 'battery-replacement'], serviceModes: ['walk_in'], serviceRadiusKm: 0,
    lat: -1.2186, lng: 36.8869, area: 'Roysambu', city: 'Nairobi', hours: everyDay,
    services: [s('trm-screen', 'phone-screen-repair', 'Screen replacement', 2_200, 'About 1 hour', 'Comes with a 30-day warranty.')],
  },
  {
    id: 'ngara-print-pc', displayName: 'Ngara Print & PC Services', headline: 'Printer and desktop repairs for offices and cyber cafés',
    bio: 'Ink tank servicing, paper jams, head cleaning and desktop PC repairs.',
    serviceCategoryIds: ['printer-repair', 'computer-repair'], serviceModes: ['walk_in', 'home_visit'], serviceRadiusKm: 10,
    lat: -1.2741, lng: 36.825, area: 'Ngara', city: 'Nairobi', hours: weekdays,
    services: [
      s('ngara-printer', 'printer-repair', 'Printer service', 1_500, 'Same day', 'Head cleaning, jams and ink system flush.'),
      s('ngara-desktop', 'computer-repair', 'Desktop PC repair', 1_500, '1 to 2 days', 'Power supply, RAM and boot problems.'),
    ],
  },
  {
    id: 'eastlands-electronics-workshop', displayName: 'Eastlands Electronics Workshop', headline: 'TV, sound system and console repairs',
    bio: 'LED TV backlights, power boards, HDMI ports and sound systems.',
    serviceCategoryIds: ['tv-electronics-repair', 'console-repair'], serviceModes: ['walk_in', 'home_visit'], serviceRadiusKm: 12,
    lat: -1.2966, lng: 36.8873, area: 'Donholm', city: 'Nairobi', hours: weekdays,
    services: [
      s('eastlands-backlight', 'tv-electronics-repair', 'TV backlight repair', 3_000, '1 to 3 days', 'Fixes TVs with sound but no picture.'),
      s('eastlands-hdmi', 'console-repair', 'Console HDMI port replacement', 4_500, '1 to 2 days', 'For PS4, PS5 and Xbox.'),
    ],
  },
  {
    id: 'rongai-tech-fixers', displayName: 'Rongai Tech Fixers', headline: 'Phones and TVs fixed in Rongai',
    bio: 'Friendly local repairs for phones, TVs and radios.',
    serviceCategoryIds: ['phone-repair', 'tv-electronics-repair', 'charging-port-repair'], serviceModes: ['walk_in'], serviceRadiusKm: 0,
    lat: -1.3963, lng: 36.7442, area: 'Ongata Rongai', city: 'Kajiado', hours: everyDay,
    services: [
      s('rongai-phone', 'phone-repair', 'General phone repair', 1_000, 'Same day', 'Software flashing, buttons, speakers and microphones.'),
      s('rongai-tv', 'tv-electronics-repair', 'TV repair', 2_000, '1 to 3 days', 'Power, picture and sound faults.'),
    ],
  },
  {
    id: 'karen-home-network', displayName: 'Karen Home Network Solutions', headline: 'Wi-Fi that reaches every room',
    bio: 'Router setup, mesh Wi-Fi, CCTV networking and remote help for home internet.',
    serviceCategoryIds: ['networking-internet', 'software-support'], serviceModes: ['home_visit', 'remote'], serviceRadiusKm: 20,
    lat: -1.3197, lng: 36.7073, area: 'Karen', city: 'Nairobi', hours: weekdays,
    services: [
      s('karen-wifi', 'networking-internet', 'Home Wi-Fi setup', 2_500, 'Same day', 'Router or mesh setup and a coverage check in every room.'),
      s('karen-remote', 'software-support', 'Remote tech help (per hour)', 1_000, 'Same day', 'Email, printers, phone setup and backups over a video call.'),
    ],
  },
  {
    id: 'coastline-mobile-repairs', displayName: 'Coastline Mobile Repairs', headline: 'Phone repairs in Mombasa town',
    bio: 'Screens, water damage and charging problems, often fixed the same day.',
    serviceCategoryIds: ['phone-repair', 'phone-screen-repair', 'water-damage-repair', 'charging-port-repair'], serviceModes: ['walk_in'], serviceRadiusKm: 0,
    lat: -4.0612, lng: 39.6682, area: 'Town', city: 'Mombasa', hours: everyDay,
    services: [
      s('coast-screen', 'phone-screen-repair', 'Screen replacement', 2_500, 'Same day', 'Most popular models in stock.'),
      s('coast-water', 'water-damage-repair', 'Water damage treatment', 1_500, '1 to 2 days', 'Beach and rain accidents are our speciality.'),
    ],
  },
  {
    id: 'lakeside-computer-centre', displayName: 'Lakeside Computer Centre', headline: 'Computers, laptops and printers in Kisumu',
    bio: 'Repairs and servicing for schools, offices and students.',
    serviceCategoryIds: ['computer-repair', 'laptop-repair', 'printer-repair'], serviceModes: ['walk_in', 'home_visit'], serviceRadiusKm: 15,
    lat: -0.1022, lng: 34.7617, area: 'CBD', city: 'Kisumu', hours: weekdays,
    services: [
      s('lakeside-laptop', 'laptop-repair', 'Laptop repair', 2_000, '1 to 3 days', 'Screens, keyboards, hinges and charging faults.'),
      s('lakeside-printer', 'printer-repair', 'Printer repair', 1_500, 'Same day', 'All major brands.'),
    ],
  },
  {
    id: 'nakuru-data-rescue', displayName: 'Nakuru Data Rescue Lab', headline: 'Recover photos and files from dead devices',
    bio: 'Data recovery from phones, hard drives, memory cards and flash disks. No data, no fee.',
    serviceCategoryIds: ['data-recovery', 'software-support'], serviceModes: ['walk_in', 'remote'], serviceRadiusKm: 0,
    lat: -0.2833, lng: 36.0667, area: 'Town', city: 'Nakuru', hours: weekdays,
    services: [
      s('nakuru-recovery', 'data-recovery', 'Data recovery', 5_000, '2 to 5 days', 'Free assessment first; you only pay if we recover your files.'),
      s('nakuru-backup', 'software-support', 'Phone backup and transfer', 800, 'Same day', 'Move contacts, photos and WhatsApp to a new phone.'),
    ],
  },
  {
    id: 'eldoret-console-tv-clinic', displayName: 'Eldoret Console & TV Clinic', headline: 'Game consoles and TVs back in action',
    bio: 'PlayStation, Xbox and TV repairs, including overheating and disc drive faults.',
    serviceCategoryIds: ['console-repair', 'tv-electronics-repair'], serviceModes: ['walk_in'], serviceRadiusKm: 0,
    lat: 0.5143, lng: 35.2698, area: 'Town', city: 'Eldoret', hours: everyDay,
    services: [
      s('eldoret-console', 'console-repair', 'Console service and cleaning', 2_500, 'Same day', 'Fixes overheating and loud fans.'),
      s('eldoret-tv', 'tv-electronics-repair', 'TV repair', 2_000, '1 to 3 days', 'LED and smart TV faults.'),
    ],
  },
];
