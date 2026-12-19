import type { Role, RoleMeta } from '../types/auth';

export const ROLES = {
  ADMIN: 'admin',
  STAFF: 'staff',
  INSTRUCTOR: 'instructor',
  LEARNER: 'learner',
} as const;

export const ROLE_META: Record<Role, RoleMeta> = {
  [ROLES.ADMIN]: {
    label: 'Admin',
    defaultPath: '/dashboard',
    badgeClass: 'bg-orange-50 text-[#EA580C] border-orange-200',
    description: 'Full platform oversight, operations, and user administration.',
  },
  [ROLES.STAFF]: {
    label: 'Staff',
    defaultPath: '/dashboard',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    description: 'Front-desk coordination, learners, bookings, and billing.',
  },
  [ROLES.INSTRUCTOR]: {
    label: 'Instructor',
    defaultPath: '/dashboard',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    description: 'Schedule management, learner progress, and lesson records.',
  },
  [ROLES.LEARNER]: {
    label: 'Learner',
    defaultPath: '/dashboard',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    description: 'Course overview, bookings, progress, and licence status.',
  },
};
