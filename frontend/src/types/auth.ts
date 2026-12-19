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
}

export interface MockUser extends User {
  password: string;
}

export interface RegisterAdminInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  inviteCode?: string;
}

export interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  hasAdminAccount: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
  registerAdmin: (input: RegisterAdminInput) => Promise<User>;
  updateSelfProfile: (values: { name: string; email: string; phone: string }) => void;
  changeSelfPassword: (currentPassword: string, newPassword: string) => void;
}
