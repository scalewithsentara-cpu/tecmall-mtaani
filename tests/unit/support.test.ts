import { describe, expect, it } from 'vitest';
import { showsFloatingWhatsApp, supportWhatsappLink } from '../../shared/support';

describe('TechMtaani WhatsApp button', () => {
  it('opens a chat with 0735 114 714', () => {
    expect(supportWhatsappLink()).toMatch(/^https:\/\/wa\.me\/254735114714\?text=Hi%20TechMtaani/);
  });

  it('shows on the main browsing pages', () => {
    for (const p of ['/', '/nearby', '/nearby/', '/marketplace']) expect(showsFloatingWhatsApp(p)).toBe(true);
  });

  it('stays off shop pages, product pages, chats and forms', () => {
    for (const p of ['/iconictechstore', '/nearby/shop/x', '/marketplace/x', '/marketplace/seller/x', '/enquiries', '/support', '/business', '/diagnostics', '/admin'])
      expect(showsFloatingWhatsApp(p)).toBe(false);
  });
});
