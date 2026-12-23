import { whatsappLink } from './contact.js';

/** TechMtaani's own WhatsApp line. Shops have their own numbers on their own pages. */
export const SUPPORT_WHATSAPP = '+254735114714';

/** Opens a chat with TechMtaani with the first words already typed. */
export function supportWhatsappLink(text = 'Hi TechMtaani, I need help with '): string {
  return whatsappLink(SUPPORT_WHATSAPP, text);
}

const FLOATING_ON = ['/', '/nearby', '/marketplace'];

/**
 * Where the floating button shows. It stays off shop and product pages, which carry the
 * shop's own WhatsApp button, off pages with forms or chats it would cover, and off
 * Support, which has its own WhatsApp card.
 */
export function showsFloatingWhatsApp(pathname: string): boolean {
  return FLOATING_ON.includes(pathname.replace(/\/+$/, '') || '/');
}
