import {
  BadgeCheck,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  Car,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  Settings,
  TrendingUp,
  UserCheck,
  UserCircle,
  Users,
} from 'lucide-react';
import type { Role } from '../types/auth';
import type { NavItem } from '../types/navigation';
import { hasPermission } from './permissions';
import { ROLES } from './roles';

export const NAVIGATION_BY_ROLE: Record<Role, NavItem[]> = {
  [ROLES.ADMIN]: [
    { key: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, permission: 'modules:view_all' },
    { key: 'learners', label: 'Learners', path: '/learners', icon: Users, permission: 'learners:manage' },
    { key: 'instructors', label: 'Instructors', path: '/instructors', icon: UserCheck, permission: 'instructors:manage' },
    { key: 'courses', label: 'Courses', path: '/courses', icon: BookOpen, permission: 'courses:manage' },
    { key: 'bookings', label: 'Bookings', path: '/bookings', icon: CalendarDays, permission: 'bookings:manage' },
    { key: 'attendance', label: 'Attendance', path: '/attendance', icon: CalendarCheck2, permission: 'attendance:view' },
    { key: 'vehicles', label: 'Vehicles', path: '/vehicles', icon: Car, permission: 'vehicles:manage' },
    { key: 'payments', label: 'Payments', path: '/payments', icon: CreditCard, permission: 'payments:manage' },
    { key: 'licence-tracking', label: 'Licence Tracking', path: '/licence-tracking', icon: BadgeCheck, permission: 'licences:manage' },
    { key: 'settings', label: 'Settings', path: '/settings', icon: Settings, permission: 'settings:access' },
  ],
  [ROLES.STAFF]: [
    { key: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { key: 'learners', label: 'Learners', path: '/learners', icon: Users, permission: 'learners:manage' },
    { key: 'courses', label: 'Courses', path: '/courses', icon: BookOpen, permission: 'courses:view' },
    { key: 'bookings', label: 'Bookings', path: '/bookings', icon: CalendarDays, permission: 'bookings:manage' },
    { key: 'attendance', label: 'Attendance', path: '/attendance', icon: CalendarCheck2, permission: 'attendance:view' },
    { key: 'payments', label: 'Payments', path: '/payments', icon: CreditCard, permission: 'payments:record' },
    { key: 'licence-tracking', label: 'Licence Tracking', path: '/licence-tracking', icon: BadgeCheck, permission: 'licences:manage' },
    { key: 'settings', label: 'Settings', path: '/settings', icon: Settings, permission: 'settings:access' },
  ],
  [ROLES.INSTRUCTOR]: [
    { key: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, permission: 'instructor:dashboard' },
    { key: 'my-bookings', label: 'My Bookings', path: '/my-bookings', icon: CalendarDays, permission: 'instructor:bookings' },
    { key: 'my-learners', label: 'My Learners', path: '/my-learners', icon: Users, permission: 'instructor:learners' },
    { key: 'lesson-records', label: 'Lesson Records', path: '/lesson-records', icon: ClipboardList, permission: 'instructor:lesson_records' },
    { key: 'my-attendance', label: 'My Attendance', path: '/my-attendance', icon: CalendarCheck2, permission: 'instructor:attendance' },
    { key: 'my-profile', label: 'My Profile', path: '/my-profile', icon: UserCircle, permission: 'instructor:profile' },
  ],
  [ROLES.LEARNER]: [
    { key: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, permission: 'learner:dashboard' },
    { key: 'my-courses', label: 'My Courses', path: '/my-courses', icon: BookOpen, permission: 'learner:courses' },
    { key: 'my-bookings', label: 'My Bookings', path: '/my-bookings', icon: CalendarDays, permission: 'learner:bookings' },
    { key: 'my-progress', label: 'My Progress', path: '/my-progress', icon: TrendingUp, permission: 'learner:progress' },
    { key: 'payments', label: 'Payments', path: '/payments', icon: CreditCard, permission: 'learner:payments' },
    { key: 'licence-details', label: 'Licence Details', path: '/licence-details', icon: BadgeCheck, permission: 'learner:licences' },
    { key: 'my-profile', label: 'My Profile', path: '/my-profile', icon: UserCircle, permission: 'learner:profile' },
  ],
};

export function getNavigationForRole(role?: Role): NavItem[] {
  if (!role) return [];
  const items = NAVIGATION_BY_ROLE[role] ?? [];
  return items.filter((item) => hasPermission(role, item.permission));
}

export function getNavItemByPath(role: Role | undefined, pathname: string): NavItem | null {
  const items = getNavigationForRole(role);
  return items.find((item) => item.path === pathname) ?? null;
}
