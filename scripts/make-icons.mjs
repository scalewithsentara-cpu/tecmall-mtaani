// Renders the PNG app icons in public/icons/ (and og-default.png) from public/favicon.svg.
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

// Link preview image (WhatsApp, Facebook...) at 1200x630.
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;800&display=swap" rel="stylesheet">
<style>body{margin:0;width:1200px;height:630px;background:#10234A;font-family:Outfit,sans-serif;position:relative;overflow:hidden}
.c{position:absolute;right:-160px;top:-260px;width:660px;height:660px;border-radius:50%;background:#0d388f}
.row{position:absolute;left:90px;top:184px;display:flex;align-items:center;gap:30px}.row svg{width:130px;height:130px}
h1{margin:0;font-size:96px;font-weight:800;color:#fff;letter-spacing:-1px}h1 span{color:#FFD43B}
p{position:absolute;left:90px;top:344px;margin:0;font-size:40px;line-height:1.3;color:#d6deef;width:860px}
.u{position:absolute;left:90px;bottom:62px;font-size:30px;font-weight:800;color:#FFD43B}</style>
<div class="c"></div><div class="row">${svg}<h1>Tech<span>Mtaani</span></h1></div>
<p>Diagnose gadget problems, find nearby repair shops and buy from trusted sellers.</p><div class="u">techmtaani.online</div>`, { waitUntil: 'networkidle' });
await page.screenshot({ path: 'public/og-default.png' });
await browser.close();
