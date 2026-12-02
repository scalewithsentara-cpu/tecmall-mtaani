/** One person in the admin People list (GET /api/admin-users). */
export type AdminUserRow = {
  uid: string;
  email: string | null;
  name: string | null;
  phone: string | null;
  signIn: string[];
  emailVerified: boolean;
  disabled: boolean;
  createdAt: string | null;
  lastActiveAt: string | null;
  hasProfile: boolean;
  roles: string[];
  status: 'active' | 'suspended';
  business: { repairs: boolean; sales: boolean; name: string | null };
};
