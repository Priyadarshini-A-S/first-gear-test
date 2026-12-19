import {
  BadgeCheck,
  BookOpen,
  BrainCircuit,
  CalendarDays,
  CalendarOff,
  Car,
  ClipboardList,
  CreditCard,
  FileCheck2,
  LayoutDashboard,
  LifeBuoy,
  Settings,
  TrendingUp,
  UserCheck,
  UserCircle,
  Users,
  Wrench,
} from 'lucide-react';
import type { Role } from '../types/auth';
import type { NavItem } from '../types/navigation';
import { hasPermission } from './permissions';
import { ROLES } from './roles';

const help: NavItem = {
  key: 'help',
  label: 'Help & Guides',
  path: '/help',
  icon: LifeBuoy,
  permission: 'help:access',
  description: 'Short guides for every page and a button to replay the walkthrough.',
};

export const NAVIGATION_BY_ROLE: Record<Role, NavItem[]> = {
  [ROLES.ADMIN]: [
    { key: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, permission: 'modules:view_all', description: "Today's lessons, collections, alerts and school totals." },
    { key: 'learners', label: 'Learners', path: '/learners', icon: Users, permission: 'learners:manage', description: 'Register learners, enrol them in courses and update licence status.' },
    { key: 'learner-assignment', label: 'Learner Assignment', path: '/learner-assignment', icon: UserCheck, permission: 'learners:assign_instructor', description: 'Assign each learner a primary instructor.' },
    { key: 'instructors', label: 'Instructors', path: '/instructors', icon: UserCheck, permission: 'instructors:manage', description: 'Instructor profiles, qualifications and availability.' },
    { key: 'courses', label: 'Courses', path: '/courses', icon: BookOpen, permission: 'courses:manage', description: 'Course catalogue: fees, lesson counts and durations.' },
    { key: 'bookings', label: 'Lessons & Scheduling', path: '/bookings', icon: CalendarDays, permission: 'bookings:manage', description: 'Schedule, reschedule and cancel lessons with automatic conflict checks.' },
    { key: 'leave-management', label: 'Leave Management', path: '/leave-management', icon: CalendarOff, permission: 'leave:manage', description: 'Review staff leave and learner absence requests.' },
    {
      key: 'fleet-management',
      label: 'Fleet Management',
      path: '/fleet/overview',
      icon: Car,
      permission: 'vehicles:manage',
      description: 'Vehicles, servicing and document expiry.',
      children: [
        { key: 'fleet-overview', label: 'Vehicles', path: '/fleet/overview', icon: LayoutDashboard, permission: 'vehicles:manage' },
        { key: 'fleet-maintenance', label: 'Maintenance & Servicing', path: '/fleet/maintenance', icon: Wrench, permission: 'vehicles:manage' },
        { key: 'fleet-documents', label: 'Document Tracking', path: '/fleet/documents', icon: FileCheck2, permission: 'vehicles:manage' },
      ],
    },
    { key: 'payments', label: 'Payments', path: '/payments', icon: CreditCard, permission: 'payments:manage', description: 'Record payments, track balances, refunds and receipts.' },
    { key: 'intelligence', label: 'FirstGear Intelligence', path: '/intelligence', icon: BrainCircuit, permission: 'analytics:view_all', description: 'Instructor performance analytics built from live lesson, feedback and licence data.' },
    { key: 'settings', label: 'Settings', path: '/settings', icon: Settings, permission: 'settings:access', description: 'User accounts, your profile, password and walkthroughs.' },
    help,
  ],
  [ROLES.STAFF]: [
    { key: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, description: "Today's lessons, collections and alerts." },
    { key: 'learners', label: 'Learners', path: '/learners', icon: Users, permission: 'learners:manage', description: 'Register learners, enrol them in courses and update licence status.' },
    { key: 'learner-assignment', label: 'Learner Assignment', path: '/learner-assignment', icon: UserCheck, permission: 'learners:assign_instructor', description: 'Assign each learner a primary instructor.' },
    { key: 'courses', label: 'Courses', path: '/courses', icon: BookOpen, permission: 'courses:view', description: 'Course fees and lesson counts.' },
    { key: 'bookings', label: 'Lessons & Scheduling', path: '/bookings', icon: CalendarDays, permission: 'bookings:manage', description: 'Schedule, reschedule and cancel lessons with automatic conflict checks.' },
    { key: 'my-leave-requests', label: 'My Leave Requests', path: '/my-leave-requests', icon: CalendarOff, permission: 'leave:staff_self', description: 'Request leave and track approvals.' },
    { key: 'payments', label: 'Payments', path: '/payments', icon: CreditCard, permission: 'payments:record', description: 'Record desk payments and check learner balances.' },
    { key: 'settings', label: 'Settings', path: '/settings', icon: Settings, permission: 'settings:access', description: 'Your profile, password and walkthroughs.' },
    help,
  ],
  [ROLES.INSTRUCTOR]: [
    { key: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, permission: 'instructor:dashboard', description: "Today's lessons and lessons waiting for an update." },
    { key: 'my-bookings', label: 'My Lessons', path: '/my-bookings', icon: CalendarDays, permission: 'instructor:bookings', description: 'Your assigned lessons. Mark them completed or record a learner absence.' },
    { key: 'my-learners', label: 'My Learners', path: '/my-learners', icon: Users, permission: 'instructor:learners', description: 'Learners assigned to you and their progress.' },
    { key: 'lesson-records', label: 'Lesson Records', path: '/lesson-records', icon: ClipboardList, permission: 'instructor:lesson_records', description: 'Notes, feedback and skill assessments for completed lessons.' },
    { key: 'my-performance', label: 'My Performance', path: '/my-performance', icon: TrendingUp, permission: 'analytics:view_own', description: 'Your FirstGear Intelligence score, feedback and trends.' },
    { key: 'leave-management', label: 'Leave Management', path: '/leave-management', icon: CalendarOff, permission: 'leave:instructor', description: 'Request leave and track approvals.' },
    { key: 'my-profile', label: 'My Profile', path: '/my-profile', icon: UserCircle, permission: 'instructor:profile', description: 'Your details and password.' },
    help,
  ],
  [ROLES.LEARNER]: [
    { key: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, permission: 'learner:dashboard', description: 'Your next lessons, balance and licence status at a glance.' },
    { key: 'my-courses', label: 'My Courses', path: '/my-courses', icon: BookOpen, permission: 'learner:courses', description: 'Courses you are enrolled in and your lesson progress.' },
    { key: 'my-bookings', label: 'My Lessons', path: '/my-bookings', icon: CalendarDays, permission: 'learner:bookings', description: 'Upcoming, completed and cancelled lessons with instructor feedback.' },
    { key: 'my-progress', label: 'My Progress', path: '/my-progress', icon: TrendingUp, permission: 'learner:progress', description: 'Skill assessments and progress notes from your instructors.' },
    { key: 'payments', label: 'Payments', path: '/payments', icon: CreditCard, permission: 'learner:payments', description: 'Pay fees online, see your balance and download receipts.' },
    { key: 'licence-details', label: 'Licence Status', path: '/licence-details', icon: BadgeCheck, permission: 'learner:licences', description: 'The current status of your licence application.' },
    { key: 'my-absence-requests', label: 'My Absence Requests', path: '/my-absence-requests', icon: CalendarOff, permission: 'leave:learner_self', description: 'Tell the school when you cannot attend.' },
    { key: 'my-profile', label: 'My Profile', path: '/my-profile', icon: UserCircle, permission: 'learner:profile', description: 'Your details and password.' },
    help,
  ],
};

export function getNavigationForRole(role?: Role): NavItem[] {
  if (!role) return [];
  const items = NAVIGATION_BY_ROLE[role] ?? [];
  return items
    .filter((item) => hasPermission(role, item.permission))
    .map((item) => (item.children ? { ...item, children: item.children.filter((child) => hasPermission(role, child.permission)) } : item));
}

export function getNavItemByPath(role: Role | undefined, pathname: string): NavItem | null {
  for (const item of getNavigationForRole(role)) {
    if (item.path === pathname) return item;
    const child = item.children?.find((c) => c.path === pathname);
    if (child) return child;
  }
  return null;
}
