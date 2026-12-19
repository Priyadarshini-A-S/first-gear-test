import { ROLES } from '../config/roles';
import type { MockUser } from '../types/auth';
import type { ManagedUser } from '../types/user';

/**
 * Mock authentication accounts for local sign-in.
 * Replace with real API authentication in later stages.
 */
export const MOCK_AUTH_USERS: MockUser[] = [
  {
    id: 'usr-admin-01',
    name: 'Elena Vance',
    email: 'admin@firstgear.com',
    phone: '+1 (555) 201-4400',
    password: 'Password123!',
    role: ROLES.ADMIN,
  },
  {
    id: 'usr-staff-01',
    name: 'Marcus Reid',
    email: 'staff@firstgear.com',
    phone: '+1 (555) 201-4418',
    password: 'Password123!',
    role: ROLES.STAFF,
  },
  {
    id: 'usr-instructor-01',
    name: 'David Miller',
    email: 'instructor@firstgear.com',
    phone: '+1 (555) 310-8821',
    password: 'Password123!',
    role: ROLES.INSTRUCTOR,
  },
  {
    id: 'usr-learner-01',
    name: 'Sophia Chen',
    email: 'learner@firstgear.com',
    phone: '+1 (555) 480-1120',
    password: 'Password123!',
    role: ROLES.LEARNER,
  },
];

/**
 * Mock user directory for Admin User Management.
 * Changes made in the UI update React state only.
 */
export const MOCK_MANAGED_USERS: ManagedUser[] = [
  {
    id: 'usr-admin-01',
    name: 'Elena Vance',
    email: 'admin@firstgear.com',
    phone: '+1 (555) 201-4400',
    role: ROLES.ADMIN,
    status: 'active',
    joinedAt: '2025-01-12',
  },
  {
    id: 'usr-staff-01',
    name: 'Marcus Reid',
    email: 'staff@firstgear.com',
    phone: '+1 (555) 201-4418',
    role: ROLES.STAFF,
    status: 'active',
    joinedAt: '2025-02-04',
  },
  {
    id: 'usr-staff-02',
    name: 'Priya Nair',
    email: 'priya.nair@firstgear.com',
    phone: '+1 (555) 201-4492',
    role: ROLES.STAFF,
    status: 'active',
    joinedAt: '2025-04-19',
  },
  {
    id: 'usr-instructor-01',
    name: 'David Miller',
    email: 'instructor@firstgear.com',
    phone: '+1 (555) 310-8821',
    role: ROLES.INSTRUCTOR,
    status: 'active',
    joinedAt: '2025-01-28',
  },
  {
    id: 'usr-instructor-02',
    name: 'Hannah Brooks',
    email: 'hannah.brooks@firstgear.com',
    phone: '+1 (555) 310-8874',
    role: ROLES.INSTRUCTOR,
    status: 'active',
    joinedAt: '2025-03-11',
  },
  {
    id: 'usr-instructor-03',
    name: 'Carlos Mendez',
    email: 'carlos.mendez@firstgear.com',
    phone: '+1 (555) 310-8910',
    role: ROLES.INSTRUCTOR,
    status: 'inactive',
    joinedAt: '2024-11-05',
  },
  {
    id: 'usr-learner-01',
    name: 'Sophia Chen',
    email: 'learner@firstgear.com',
    phone: '+1 (555) 480-1120',
    role: ROLES.LEARNER,
    status: 'active',
    joinedAt: '2026-08-14',
  },
  {
    id: 'usr-learner-02',
    name: 'Liam O’Connor',
    email: 'liam.oconnor@example.com',
    phone: '+1 (555) 480-1188',
    role: ROLES.LEARNER,
    status: 'active',
    joinedAt: '2026-09-02',
  },
  {
    id: 'usr-learner-03',
    name: 'Amara Patel',
    email: 'amara.patel@example.com',
    phone: '+1 (555) 480-1245',
    role: ROLES.LEARNER,
    status: 'active',
    joinedAt: '2026-10-10',
  },
  {
    id: 'usr-learner-04',
    name: 'Noah Takahashi',
    email: 'noah.takahashi@example.com',
    phone: '+1 (555) 480-1309',
    role: ROLES.LEARNER,
    status: 'inactive',
    joinedAt: '2026-05-22',
  },
];
