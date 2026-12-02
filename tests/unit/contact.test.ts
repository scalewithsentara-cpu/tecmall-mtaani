import { describe, expect, it } from 'vitest';
import { formatPhone, normalizePhone, whatsappLink } from '../../shared/contact';

describe('normalizePhone', () => {
  it.each([
    ['0712 345 678', '+254712345678'],
    ['712345678', '+254712345678'],
    ['254712345678', '+254712345678'],
    ['+254 712-345-678', '+254712345678'],
    ['0110 000 000', '+254110000000'],
    ['+44 20 7946 0958', '+442079460958'],
  ])('%s → %s', (input, out) => expect(normalizePhone(input)).toBe(out));

  it.each(['', 'call me', '12345', '0812345678'])('rejects %j', (input) => expect(normalizePhone(input)).toBeNull());
});

describe('display and links', () => {
  it('formats Kenyan numbers the local way', () => expect(formatPhone('+254712345678')).toBe('0712 345 678'));
  it('builds a WhatsApp link with a ready message', () =>
    expect(whatsappLink('+254712345678', 'Hi there')).toBe('https://wa.me/254712345678?text=Hi%20there'));
});
