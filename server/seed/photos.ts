/**
 * Free stock photos for the sample products, so the catalog does not look empty before
 * real product photos are uploaded. All are from Unsplash under the Unsplash License
 * (free for commercial use, no attribution required; https://unsplash.com/license),
 * hotlinked from images.unsplash.com as Unsplash asks. Unsplash+ photos are excluded.
 *
 * They are illustrative, not the exact product: Android phones and Windows laptops use
 * generic, unbranded shots, and Apple photos are only used on Apple listings. The app
 * labels them "Sample photo". Photos an admin uploads (imageUrls) always come first.
 *
 * Keyed by SEED_LISTINGS id; the value is the Unsplash photo id. Listings without a good
 * match (the UPS) are left out and keep their category icon. Checked 2026-11-28.
 */
export const STOCK_PHOTOS: Record<string, string> = {
  // Phones
  'itel-a06': '1592890288564-76628a30a657',
  'samsung-galaxy-a07': '1598965402089-897ce52e8355',
  'tecno-spark-40': '1612442443556-09b5b309e637',
  'infinix-hot-70': '1640936343842-268f9d87e764',
  'samsung-galaxy-a17': '1640936343842-268f9d87e764',
  'xiaomi-redmi-note-14': '1612442443556-09b5b309e637',
  'samsung-galaxy-a27': '1598965402089-897ce52e8355',
  'tecno-camon-50': '1592890288564-76628a30a657',
  'samsung-galaxy-a37': '1612442443556-09b5b309e637',
  'samsung-galaxy-a56': '1640936343842-268f9d87e764',
  'apple-iphone-16e': '1634403665481-74948d815f03',
  'apple-iphone-17-pro-max': '1523206489230-c012c64b2b48',
  'nokia-105': '1559312379-6eff3ba65888',
  'samsung-galaxy-a16-refurb': '1598965402089-897ce52e8355',
  // Laptops
  'hp-elitebook-840-g6-refurb': '1593642632823-8f785ba67e45',
  'dell-latitude-5420-refurb': '1588872657578-7efd1f1555ed',
  'asus-vivobook-15': '1618424181497-157f25b6ddd5',
  'hp-250-g10': '1593642702821-c8da6771f0c6',
  'lenovo-ideapad-slim-3': '1531297484001-80022131f5a1',
  'apple-macbook-air-13-m4': '1611186871348-b1ce696e52c9',
  // Tablets
  'samsung-galaxy-tab-a9': '1766241632392-1c84994a5e62',
  'lenovo-tab-m11': '1726217055743-5e0238ba883c',
  'apple-ipad-11': '1561154464-82e9adf32764',
  // TVs
  'hisense-32-hd': '1584280795027-321f4d68e77b',
  'vitron-43-smart': '1567690187548-f07b1d7bf5a9',
  'hisense-43-led': '1461151304267-38535e780c79',
  'hisense-55-4k-smart': '1593784991251-92ded75ea290',
  'samsung-65-crystal-uhd': '1595935736128-db1f0a261263',
  // Audio
  'oraimo-freepods-4': '1578319439584-104c94d37305',
  'jbl-flip-6': '1608043152269-423dbba4e7e1',
  'sony-wh-ch720n': '1618366712010-f4ae9c647dcb',
  'apple-airpods-4': '1606841837239-c5a1a4a07af7',
  // Wearables
  'xiaomi-redmi-watch-5-active': '1660844817855-3ecc7ef21f12',
  'samsung-galaxy-watch-8': '1553545204-4f7d339aa06a',
  'apple-watch-series-11': '1546868871-7041f2a55e12',
  // Gaming
  'sony-ps5-slim-digital': '1622297845775-5ff3fef71d13',
  'sony-ps5-slim-disc': '1606144042614-b2417e99c4e3',
  'sony-ps5-standard-refurb': '1607853202273-797f1c22a38e',
  'sony-dualsense': '1670535787435-63a39a5b8d32',
  'microsoft-xbox-series-s': '1682939634659-3091157aa3ec',
  // Networking
  'tenda-n301': '1516044734145-07ca8eef8731',
  'tp-link-archer-c6': '1606904825846-647eb07f5be2',
  'tp-link-deco-m4-2pack': '1681383064412-171e5bee5f6e',
  // Printers
  'hp-laserjet-m111w': '1612815154858-60aa4c59eaa6',
  'epson-ecotank-l3250': '1650094980833-7373de26feb6',
  'hp-smart-tank-515': '1708793699492-5fa208f52dcb',
  // Power
  'oraimo-traveler-20000': '1566554738544-d962991c3fee',
  'ecoflow-river-2': '1681263810102-ee12f623a5f3',
  // Accessories
  'generic-usb-c-cable': '1595756630452-736bc8ef3693',
  'sandisk-ultra-microsd-128': '1499336969384-ebe67b79faa8',
  'samsung-25w-charger': '1770417999831-1c070eb628e6',
  'anker-20w-charger': '1725304382197-663ae3864750',
  'tempered-glass-protector': '1567428486597-8c5328fd3816',
};

/** Hotlink URL for an Unsplash photo id, cropped square-ish and sized for cards and detail pages. */
export const stockPhotoUrl = (photoId: string) =>
  `https://images.unsplash.com/photo-${photoId}?auto=format&fit=crop&w=900&h=675&q=75`;
