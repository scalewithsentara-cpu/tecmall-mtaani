/**
 * The shared look of every TechMtaani email (welcome emails and shop updates): navy
 * header with the logo, greeting, short paragraphs, an optional row of numbers, numbered
 * steps, one yellow button and a small footer. Table layout and inline styles only, so it
 * looks the same in Gmail, Outlook and phone mail apps. Every email also has a plain-text part.
 */

export type Email = { to: string; subject: string; html: string; text: string; headers?: Record<string, string> };
export type Mailer = (email: Email) => Promise<void>;
export type Step = { title: string; text: string; href: string; cta: string };
export type Stat = { value: string; label: string };
export type Footer = { html: string; text: string };

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

// Words that start a business name or a placeholder rather than a person's first name.
const NOT_A_NAME = new Set(['the', 'a', 'an', 'my', 'our', 'mr', 'mrs', 'ms', 'dr', 'test', 'testing', 'shop', 'store', 'user', 'admin', 'hello', 'hi', 'info', 'na', 'none']);
const BUSINESS_WORD = /\b(shop|shops|store|stores|repairs?|electronics?|phones?|mobiles?|computers?|laptops?|tech|technolog(y|ies)|enterprises?|ltd|limited|ventures|solutions|services|agency|hub|centre|center|accessories|gadgets?|co)\b/i;

/** A person's first name for the greeting, or '' when the name is missing or looks like a business. */
export function firstName(name?: string | null): string {
  const clean = (name ?? '').trim();
  if (!clean || BUSINESS_WORD.test(clean)) return '';
  const first = clean.split(/\s+/)[0];
  if (first.length < 2 || first.length > 30 || NOT_A_NAME.has(first.toLowerCase()) || !/^\p{L}[\p{L}'-]*$/u.test(first)) return '';
  return first.charAt(0).toUpperCase() + first.slice(1);
}

/** PNG (not SVG: many email apps block SVG). Always the live site's copy, so it loads in any inbox. */
const LOGO_URL = 'https://techmtaani.online/icons/icon-192.png';

export function emailLayout(opts: {
  preheader: string;
  greeting: string;
  intro: string[];
  stats?: Stat[];
  steps: Step[];
  stepsTitle?: string;
  button: { href: string; label: string };
  outro: string[];
  footer: Footer;
  siteUrl: string;
}) {
  const { preheader, greeting, intro, stats = [], steps, stepsTitle, button, outro, footer, siteUrl } = opts;
  const p = (t: string) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:#10234a">${esc(t)}</p>`;
  const stepRows = steps
    .map(
      (s, i) => `<tr><td style="padding:0 0 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e8f0ff;border-radius:12px"><tr>
    <td width="44" valign="top" style="padding:14px 0 14px 14px"><div style="width:30px;height:30px;border-radius:15px;background:#075bff;color:#ffffff;font-weight:700;font-size:15px;line-height:30px;text-align:center">${i + 1}</div></td>
    <td style="padding:14px 14px 14px 10px">
      <p style="margin:0 0 4px;font-size:16px;font-weight:700;color:#10234a">${esc(s.title)}</p>
      <p style="margin:0 0 6px;font-size:14px;line-height:1.5;color:#33456b">${esc(s.text)}</p>
      <a href="${esc(s.href)}" style="font-size:14px;font-weight:700;color:#075bff;text-decoration:none">${esc(s.cta)} &rarr;</a>
    </td></tr></table>
</td></tr>`,
    )
    .join('\n');
  const statCells = stats
    .map(
      (s) => `<td align="center" valign="top" width="${Math.floor(100 / stats.length)}%" style="padding:14px 6px;background:#fff8db;border-radius:12px">
      <div style="font-size:28px;font-weight:800;line-height:1.1;color:#10234a">${esc(s.value)}</div>
      <div style="margin-top:4px;font-size:13px;line-height:1.35;color:#33456b">${esc(s.label)}</div>
    </td>`,
    )
    .join('\n    <td width="8" style="font-size:0">&nbsp;</td>\n    ');

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TechMtaani</title></head>
<body style="margin:0;padding:0;background:#f3f5f9;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
  <tr><td style="background:#10234a;padding:22px 24px">
    <a href="${esc(siteUrl)}" style="text-decoration:none"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td valign="middle" style="padding-right:10px"><img src="${esc(LOGO_URL)}" width="40" height="40" alt="TechMtaani" style="display:block;border:0;border-radius:10px"></td>
      <td valign="middle" style="font-size:22px;font-weight:800;color:#ffffff">Tech<span style="color:#ffd43b">Mtaani</span></td>
    </tr></table></a>
  </td></tr>
  <tr><td style="padding:26px 24px 8px">
    <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:#10234a">${esc(greeting)}</h1>
    ${intro.map(p).join('\n    ')}
  </td></tr>${
    stats.length
      ? `
  <tr><td style="padding:0 24px 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    ${statCells}
  </tr></table></td></tr>`
      : ''
  }${
    stepsTitle
      ? `
  <tr><td style="padding:4px 24px 10px"><p style="margin:0;font-size:16px;font-weight:700;color:#10234a">${esc(stepsTitle)}</p></td></tr>`
      : ''
  }
  <tr><td style="padding:4px 24px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${stepRows}</table></td></tr>
  <tr><td align="center" style="padding:10px 24px 22px">
    <a href="${esc(button.href)}" style="display:inline-block;background:#ffd43b;color:#10234a;font-weight:800;font-size:16px;text-decoration:none;padding:14px 26px;border-radius:999px">${esc(button.label)}</a>
  </td></tr>
  <tr><td style="padding:0 24px 22px">${outro.map(p).join('\n    ')}</td></tr>
  <tr><td style="background:#f3f5f9;padding:16px 24px;font-size:12px;line-height:1.5;color:#6b7894">
    ${footer.html}
  </td></tr>
</table>
</td></tr></table>
</body></html>`;

  const text = [
    greeting,
    '',
    ...intro.flatMap((t) => [t, '']),
    ...(stats.length ? [stats.map((s) => `${s.value} ${s.label}`).join(' · '), ''] : []),
    ...(stepsTitle ? [stepsTitle, ''] : []),
    ...steps.flatMap((s, i) => [`${i + 1}. ${s.title}`, `   ${s.text}`, `   ${s.href}`, '']),
    `${button.label}: ${button.href}`,
    '',
    ...outro.flatMap((t) => [t, '']),
    '--',
    footer.text,
  ].join('\n');
  return { html, text };
}
