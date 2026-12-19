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
    badgeClass: 'bg-[#F7C8D3]/60 text-[#2D3A47] border-[#B46A72]/40',
    description: 'Full platform oversight, operations, and user administration.',
  },
  [ROLES.STAFF]: {
    label: 'Staff',
    defaultPath: '/dashboard',
    badgeClass: 'bg-[#A9B7C6]/35 text-[#2D3A47] border-[#A9B7C6]',
    description: 'Front-desk coordination, learners, bookings, and billing.',
  },
  [ROLES.INSTRUCTOR]: {
    label: 'Instructor',
    defaultPath: '/dashboard',
    badgeClass: 'bg-[#FFF7E6] text-[#2D3A47] border-[#E4DCCB]',
    description: 'Schedule management, learner progress, and lesson records.',
  },
  [ROLES.LEARNER]: {
    label: 'Learner',
    defaultPath: '/dashboard',
    badgeClass: 'bg-[#A8B58A]/35 text-[#2D3A47] border-[#A8B58A]',
    description: 'Course overview, bookings, progress, and licence status.',
  },
};
