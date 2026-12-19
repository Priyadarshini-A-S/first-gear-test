import type { Role } from '../types/auth';
import type { Permission } from '../types/permissions';
import { ROLES } from './roles';

export const ADMIN_PERMISSIONS: readonly Permission[] = [
  'modules:view_all',
  'learners:manage',
  'instructors:manage',
  'courses:manage',
  'bookings:manage',
  'vehicles:manage',
  'payments:manage',
  'licences:manage',
  'users:manage',
  'roles:assign',
  'users:toggle_status',
  'settings:access',
];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  [ROLES.ADMIN]: ADMIN_PERMISSIONS,
  // Other roles will be expanded in later stages
  [ROLES.STAFF]: ['learners:manage', 'courses:manage', 'bookings:manage', 'payments:manage', 'licences:manage', 'settings:access'],
  [ROLES.INSTRUCTOR]: ['bookings:manage', 'learners:manage', 'settings:access'],
  [ROLES.LEARNER]: ['settings:access'],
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
