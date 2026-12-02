import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_IMAGE, injectMeta } from '../../server/shops/preview';

const index = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

describe('injectMeta', () => {
  it("replaces the site's title and tags with the shop's, once each", () => {
    const html = injectMeta(index, {
      title: 'Ytech · TechMtaani',
      description: 'Laptop repairs. Ruiru, Kiambu. Call, WhatsApp or send an enquiry on TechMtaani.',
      image: 'https://blob.example/shop.jpg',
      url: 'https://techmtaani.online/ytech',
    });
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html).toContain('<title>Ytech · TechMtaani</title>');
    expect(html.match(/property="og:image"/g)).toHaveLength(1);
    expect(html).toContain('content="https://blob.example/shop.jpg"');
    expect(html.match(/name="description"/g)).toHaveLength(1);
    expect(html).toContain('<link rel="canonical" href="https://techmtaani.online/ytech" />');
    expect(html).toContain('<script type="module"');
  });

  it('escapes what shops typed', () => {
    const html = injectMeta(index, { title: '"><script>x</script>', description: 'a & b', image: DEFAULT_IMAGE, url: 'https://techmtaani.online/x' });
    expect(html).not.toContain('<script>x');
    expect(html).toContain('&quot;&gt;&lt;script&gt;');
    expect(html).toContain('a &amp; b');
  });

  it('falls back to the site preview', () => {
    const html = injectMeta(index, null);
    expect(html).toContain(DEFAULT_IMAGE);
    expect(html).toContain('<title>TechMtaani · Fix faster. Buy smarter. Grow your shop.</title>');
  });
});
