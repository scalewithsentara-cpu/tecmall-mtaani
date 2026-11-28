/** Phone and WhatsApp helpers for Kenyan numbers. Pure functions, shared by app and tests. */

/**
 * Turns the ways people write Kenyan numbers (0712 345 678, 712345678, 254712345678,
 * +254 712 345 678, 0110 000 000) into +2547XXXXXXXX / +2541XXXXXXXX.
 * Other international numbers that start with + are kept as digits. Returns null when
 * it does not look like a phone number.
 */
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/[^\d]/g, '');
  if (/^0[17]\d{8}$/.test(digits)) return `+254${digits.slice(1)}`;
  if (/^[17]\d{8}$/.test(digits)) return `+254${digits}`;
  if (/^254[17]\d{8}$/.test(digits)) return `+${digits}`;
  if (trimmed.startsWith('+') && digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  return null;
}

/** "+254712345678" → "0712 345 678" for display. Non-Kenyan numbers are shown as stored. */
export function formatPhone(phone: string): string {
  const m = /^\+254(\d{3})(\d{3})(\d{3})$/.exec(phone);
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : phone;
}

export function telLink(phone: string): string {
  return `tel:${phone}`;
}

/** wa.me link that opens a chat with a message ready to send. */
export function whatsappLink(phone: string, text?: string): string {
  const base = `https://wa.me/${phone.replace(/[^\d]/g, '')}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
