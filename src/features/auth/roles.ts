/**
 * TechMall roles (handoff brief, section 3).
 * GUESS: roles are read from a Firebase Auth custom claim named `role`, set
 * server-side (Admin SDK / Cloud Function). The client only uses this to shape
 * the UI; real enforcement belongs in Firestore/Storage rules and the backend.
 * Align with the data-model thread before relying on it.
 */
export const ROLES = ['user', 'provider', 'seller', 'business', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export function toRole(value: unknown): Role {
  return ROLES.includes(value as Role) ? (value as Role) : 'user';
}
