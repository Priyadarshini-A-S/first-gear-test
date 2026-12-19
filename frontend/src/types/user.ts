import type { Role } from './auth';

export type AccountStatus = 'active' | 'inactive';

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  status: AccountStatus;
  joinedAt: string;
}

export interface UserFormValues {
  name: string;
  email: string;
  phone: string;
  role: Role;
  status: AccountStatus;
  gender?: string;
  qualification?: string;
}
