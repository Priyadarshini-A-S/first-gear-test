import {
  BadgeCheck,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Car,
  CheckSquare,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  MessageSquare,
  Settings,
  TrendingUp,
  UserCheck,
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
    { key: 'vehicles', label: 'Vehicles', path: '/vehicles', icon: Car, permission: 'vehicles:manage' },
    { key: 'payments', label: 'Payments', path: '/payments', icon: CreditCard, permission: 'payments:manage' },
    { key: 'licence-tracking', label: 'Licence Tracking', path: '/licence-tracking', icon: BadgeCheck, permission: 'licences:manage' },
    { key: 'settings', label: 'Settings', path: '/settings', icon: Settings, permission: 'settings:access' },
  ],
  [ROLES.STAFF]: [
    { key: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { key: 'learners', label: 'Learners', path: '/learners', icon: Users, permission: 'learners:manage' },
    { key: 'courses', label: 'Courses', path: '/courses', icon: BookOpen, permission: 'courses:manage' },
    { key: 'bookings', label: 'Bookings', path: '/bookings', icon: CalendarDays, permission: 'bookings:manage' },
    { key: 'payments', label: 'Payments', path: '/payments', icon: CreditCard, permission: 'payments:manage' },
    { key: 'licence-tracking', label: 'Licence Tracking', path: '/licence-tracking', icon: BadgeCheck, permission: 'licences:manage' },
    { key: 'settings', label: 'Settings', path: '/settings', icon: Settings, permission: 'settings:access' },
  ],
  [ROLES.INSTRUCTOR]: [
    { key: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { key: 'my-schedule', label: 'My Schedule', path: '/my-schedule', icon: CalendarClock },
    { key: 'my-learners', label: 'My Learners', path: '/my-learners', icon: Users },
    { key: 'lesson-records', label: 'Lesson Records', path: '/lesson-records', icon: ClipboardList },
    { key: 'attendance', label: 'Attendance', path: '/attendance', icon: CheckSquare },
    { key: 'feedback', label: 'Feedback', path: '/feedback', icon: MessageSquare },
    { key: 'settings', label: 'Settings', path: '/settings', icon: Settings, permission: 'settings:access' },
  ],
  [ROLES.LEARNER]: [
    { key: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { key: 'my-course', label: 'My Course', path: '/my-course', icon: BookOpen },
    { key: 'my-bookings', label: 'My Bookings', path: '/my-bookings', icon: CalendarDays },
    { key: 'my-progress', label: 'My Progress', path: '/my-progress', icon: TrendingUp },
    { key: 'payments', label: 'Payments', path: '/payments', icon: CreditCard },
    { key: 'licence-tracking', label: 'Licence Tracking', path: '/licence-tracking', icon: BadgeCheck },
    { key: 'settings', label: 'Settings', path: '/settings', icon: Settings, permission: 'settings:access' },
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
