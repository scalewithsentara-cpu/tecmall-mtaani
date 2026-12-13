/**
 * Partner associations. An admin marks a member shop in /admin; the shop's provider and
 * seller documents then carry `partners: ['bnak']` and its pages show a member badge.
 * Only admins can set the field (firestore.rules adminPartnersOk).
 */
export const BNAK = {
  id: 'bnak',
  name: 'Biashara Ndogo Association of Kenya',
  short: 'BNAK',
  website: 'https://www.biasharandogo.com/',
  /** Sign-up link to give BNAK: shops who join through it show as "From BNAK link" in /admin. */
  ref: 'bnak',
} as const;

export function isBnakMember(d: { partners?: unknown } | null | undefined): boolean {
  return Array.isArray(d?.partners) && d.partners.includes(BNAK.id);
}

/** Signed up through techmtaani.online/business?ref=bnak. */
export function fromBnakLink(source: { business?: string | null } | null | undefined): boolean {
  return Boolean(source?.business?.startsWith(BNAK.ref));
}
