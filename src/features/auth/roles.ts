/**
 * TechMtaani roles and account status, per docs/data-model.md section 2.
 * Roles are a list on users/{uid}.roles (always includes 'user'; a person can
 * hold several). The client reads them only to shape the UI; Firestore and
 * Storage rules enforce access.
 */
export const ROLES = ['user', 'provider', 'seller', 'business', 'admin'] as const;
export type Role = (typeof ROLES)[number];
export type AccountStatus = 'active' | 'suspended';

export function toRoles(value: unknown): Role[] {
  const list = Array.isArray(value) ? value.filter((r): r is Role => ROLES.includes(r as Role)) : [];
  return list.includes('user') ? list : ['user', ...list];
}

export function toStatus(value: unknown): AccountStatus {
  return value === 'suspended' ? 'suspended' : 'active';
}
