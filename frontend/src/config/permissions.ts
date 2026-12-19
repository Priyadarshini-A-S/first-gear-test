import type { Role } from '../types/auth';
import type { Permission } from '../types/permissions';
import { ROLES } from './roles';

export const ADMIN_PERMISSIONS: readonly Permission[] = [
  'modules:view_all',
  'learners:manage',
  'learners:training_override',
  'learners:toggle_account',
  'instructors:manage',
  'courses:view',
  'courses:manage',
  'bookings:manage',
  'vehicles:manage',
  'payments:record',
  'payments:request_refund',
  'payments:approve_refund',
  'payments:manage',
  'licences:manage',
  'users:manage',
  'roles:assign',
  'users:toggle_status',
  'settings:access',
  'settings:profile_self',
  'settings:system',
];

export const STAFF_PERMISSIONS: readonly Permission[] = [
  'learners:manage',
  'courses:view',
  'bookings:manage',
  'payments:record',
  'payments:request_refund',
  'licences:manage',
  'settings:access',
  'settings:profile_self',
];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  [ROLES.ADMIN]: ADMIN_PERMISSIONS,
  [ROLES.STAFF]: STAFF_PERMISSIONS,
  // Instructor & Learner roles will be expanded in later stages
  [ROLES.INSTRUCTOR]: ['settings:access', 'settings:profile_self'],
  [ROLES.LEARNER]: ['settings:access', 'settings:profile_self'],
};

export function getPermissionsForRole(role?: Role): readonly Permission[] {
  if (!role) return [];
  return ROLE_PERMISSIONS[role] ?? [];
}

export function hasPermission(role: Role | undefined, permission?: Permission): boolean {
  if (!role) return false;
  if (!permission) return true;
  const permissions = getPermissionsForRole(role);
  return permissions.includes('modules:view_all') || permissions.includes(permission);
}
