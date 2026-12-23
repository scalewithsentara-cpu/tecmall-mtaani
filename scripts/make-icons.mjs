// Renders the PNG app icons in public/icons/ (and the og-home.jpg link preview) from public/favicon.svg.
// Run with: node scripts/make-icons.mjs   (needs Playwright's Chromium)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const svg = readFileSync(new URL('../public/favicon.svg', import.meta.url), 'utf8');
const inner = svg.replace(/^.*?<rect[^>]*\/>/s, '').replace(/<\/svg>\s*$/, '');
// Full-bleed square: phones cut their own rounded corners. `scale` shrinks the pin for maskable safe zones.
const square = (scale = 1) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#10234A"/><g transform="translate(32 32) scale(${scale}) translate(-32 -32)">${inner}</g></svg>`;
// Monochrome white silhouette for Android's small notification badge.
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 60C32 60 10 40 10 26.5a22 22 0 0 1 44 0C54 40 32 60 32 60z" fill="#fff"/></svg>`;

const out = [
  ['icons/icon-192.png', square(), 192],
  ['icons/icon-512.png', square(), 512],
  ['icons/maskable-512.png', square(0.78), 512],
  ['icons/apple-touch-icon.png', square(), 180],
  ['icons/favicon-32.png', svg, 32],
  ['icons/badge-96.png', badge, 96],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, markup, size] of out) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${markup}`);
  await page.screenshot({ path: `public/${file}`, omitBackground: true });
}

// Link preview picture (WhatsApp, Facebook...) at 1200x630: the top of the home page, simplified so it
// still reads at phone size. A JPEG, because WhatsApp skips large files. When the picture changes, give
// the file a new name (here, index.html and server/shops/preview.ts): the apps cache it by address.
const woman = readFileSync(new URL('../public/photos/hero-woman.webp', import.meta.url)).toString('base64');
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#FFD43B;font-family:Outfit,sans-serif;color:#10234A;position:relative;overflow:hidden}
.bar{position:absolute;inset:0 0 auto;height:104px;background:#1B2D55;display:flex;align-items:center;justify-content:space-between;padding:0 56px}
.logo{display:flex;align-items:center;gap:16px;font-size:48px;font-weight:700;letter-spacing:-1px;color:#fff}.logo svg{width:68px;height:68px}.logo b{color:#FFD43B;font-weight:700}
.url{font-size:30px;font-weight:500;color:#fff}
h1{position:absolute;left:56px;top:150px;margin:0;font-size:92px;line-height:1.02;font-weight:700;letter-spacing:-3px}
.ask{position:absolute;left:56px;top:466px;width:570px;height:100px;border-radius:26px;background:#fff;box-shadow:0 4px 0 rgba(16,35,74,.14);display:flex;align-items:center;justify-content:space-between;padding:0 14px 0 28px;font-size:32px;color:#46536F}
.ask b{background:#075BFF;color:#fff;font-weight:600;border-radius:18px;padding:16px 28px}
.w{position:absolute;right:20px;bottom:0;height:510px}</style>
<img class="w" src="data:image/webp;base64,${woman}">
<div class="bar"><div class="logo">${svg}<span>Tech<b>Mtaani</b></span></div><div class="url">techmtaani.online</div></div>
<h1>Ask anything<br>about your<br>gadget</h1>
<div class="ask">Battery at 76%, is it okay?<b>Ask</b></div>`, { waitUntil: 'networkidle' });
await page.screenshot({ path: 'public/og-home.jpg', type: 'jpeg', quality: 88 });
await browser.close();
