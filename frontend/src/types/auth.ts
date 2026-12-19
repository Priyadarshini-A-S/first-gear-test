export type Role = 'admin' | 'staff' | 'instructor' | 'learner';

export interface RoleMeta {
  label: string;
  defaultPath: string;
  badgeClass: string;
  description: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  learnerId?: string | null;
  instructorId?: string | null;
}

export interface BootstrapAdminInput {
  name: string;
  email: string;
  phone: string;
  password: string;
}

export interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  /** True while a stored session token is being validated on page load. */
  initializing: boolean;
  hasAdminAccount: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  bootstrapAdmin: (input: BootstrapAdminInput) => Promise<User>;
  updateSelfProfile: (values: { name: string; email: string; phone: string }) => Promise<void>;
  changeSelfPassword: (currentPassword: string, newPassword: string) => Promise<void>;
}
