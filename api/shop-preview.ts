import { adminConfigured, adminDb } from '../server/firebaseAdmin.js';
import { findAnswerMeta, findShopMeta, injectMeta, type PreviewTarget } from '../server/shops/preview.js';

/**
 * The app page with a shop's, or a shared answer's, link-preview tags. vercel.json routes only link-preview
 * crawlers here (WhatsApp, Facebook, Google...); people get the normal static app.
 */
let cachedIndex: { html: string; at: number } | null = null;

async function indexHtml(origin: string): Promise<string> {
  if (cachedIndex && Date.now() - cachedIndex.at < 10 * 60_000) return cachedIndex.html;
  const res = await fetch(`${origin}/index.html`);
  if (!res.ok) throw new Error(`index.html ${res.status}`);
  cachedIndex = { html: await res.text(), at: Date.now() };
  return cachedIndex.html;
}

function target(params: URLSearchParams): PreviewTarget | null {
  const slug = params.get('slug');
  const provider = params.get('provider');
  const seller = params.get('seller');
  if (slug) return { slug };
  if (provider) return { providerId: provider };
  if (seller) return { sellerId: seller };
  return null;
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const html = await indexHtml(url.origin).catch((err) => {
    console.error('shop preview index', err instanceof Error ? err.message : err);
    return null;
  });
  if (html === null) return Response.redirect(url.origin, 302);
  const answer = url.searchParams.get('answer');
  const t = target(url.searchParams);
  let meta = null;
  if (adminConfigured()) {
    if (answer) meta = await findAnswerMeta(answer, adminDb()).catch(() => null);
    else if (t) meta = await findShopMeta(t, adminDb()).catch(() => null);
  }
  return new Response(injectMeta(html, meta), {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      // Someone can stop sharing an answer, so its preview is never kept.
      'cache-control': answer ? 'no-store' : 'public, s-maxage=600, stale-while-revalidate=3600',
    },
  });
}
