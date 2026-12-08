import { expect, test } from 'vitest';
import { firstName, customerWelcome } from '../../server/email/welcome';

test('greets people by first name, but not business names or filler', () => {
  expect(firstName('Amina Wanjiru')).toBe('Amina');
  expect(firstName('jane')).toBe('Jane');
  expect(firstName("O'Neil Kamau")).toBe("O'Neil");
  for (const n of ['The Phone Clinic', 'The', 'Test', 'Ytech Repairs', 'Mama Mboga Electronics', 'Kamau Phones', '', null, 'A', '123', 'info@x.com', 'Joe Ltd']) {
    expect(firstName(n)).toBe('');
  }
  expect(customerWelcome({ name: 'The Phone Clinic', siteUrl: 'https://x' }).html).toContain('Karibu to TechMtaani!');
});
