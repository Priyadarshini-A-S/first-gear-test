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
  role: Role;
}

export interface MockUser extends User {
  password: string;
}

export interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
}
