// Frontend permissions decide what is SHOWN. Every action is also authorised by
// the backend (Backend/middleware/auth.js + per-route ownership checks); hiding a
// menu item is never relied on for security.
import type { Role } from '../types/auth';
import type { Permission } from '../types/permissions';
import { ROLES } from './roles';

export const ADMIN_PERMISSIONS: readonly Permission[] = [
  'modules:view_all',
  'learners:manage',
  'learners:licence_status',
  'learners:toggle_account',
  'learners:assign_instructor',
  'instructors:manage',
  'courses:view',
  'courses:manage',
  'bookings:manage',
  'vehicles:manage',
  'payments:record',
  'payments:approve_refund',
  'payments:manage',
  'users:manage',
  'settings:access',
  'settings:profile_self',
  'settings:system',
  'analytics:view_all',
  'leave:manage',
  'help:access',
];

export const STAFF_PERMISSIONS: readonly Permission[] = [
  'learners:manage',
  'learners:licence_status',
  'learners:assign_instructor',
  'courses:view',
  'bookings:manage',
  'payments:record',
  'settings:access',
  'settings:profile_self',
  'leave:staff_self',
  'help:access',
];

export const INSTRUCTOR_PERMISSIONS: readonly Permission[] = [
  'instructor:dashboard',
  'instructor:bookings',
  'instructor:learners',
  'instructor:lesson_records',
  'instructor:profile',
  'analytics:view_own',
  'leave:instructor',
  'help:access',
];

export const LEARNER_PERMISSIONS: readonly Permission[] = [
  'learner:dashboard',
  'learner:courses',
  'learner:bookings',
  'learner:progress',
  'learner:payments',
  'learner:licences',
  'learner:profile',
  'leave:learner_self',
  'help:access',
];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  [ROLES.ADMIN]: ADMIN_PERMISSIONS,
  [ROLES.STAFF]: STAFF_PERMISSIONS,
  [ROLES.INSTRUCTOR]: INSTRUCTOR_PERMISSIONS,
  [ROLES.LEARNER]: LEARNER_PERMISSIONS,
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
