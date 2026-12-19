import type {
  AlertItem,
  DashboardStat,
  RecentActivityItem,
  UpcomingLessonItem,
} from '../types/dashboard';

export const ADMIN_DASHBOARD_STATS: DashboardStat[] = [
  {
    id: 'total-learners',
    label: 'Total Learners',
    value: 184,
    detail: '142 active in courses',
    iconKey: 'learners',
  },
  {
    id: 'total-instructors',
    label: 'Total Instructors',
    value: 14,
    detail: '12 available today',
    iconKey: 'instructors',
  },
  {
    id: 'todays-bookings',
    label: "Today's Bookings",
    value: 28,
    detail: '6 highway & 22 city',
    iconKey: 'bookings',
  },
  {
    id: 'pending-payments',
    label: 'Pending Payments',
    value: '$3,420',
    detail: '9 invoices awaiting payment',
    iconKey: 'payments',
  },
  {
    id: 'available-vehicles',
    label: 'Available Vehicles',
    value: '11 / 14',
    detail: '2 in maintenance, 1 reserved',
    iconKey: 'vehicles',
  },
  {
    id: 'upcoming-licence-tests',
    label: 'Upcoming Licence Tests',
    value: 16,
    detail: 'Scheduled over next 7 days',
    iconKey: 'licences',
  },
];

export const ADMIN_RECENT_ACTIVITY: RecentActivityItem[] = [
  {
    id: 'act-1',
    title: 'New learner enrolled',
    description: 'Amara Patel joined the Complete Manual Package (15 lessons).',
    timestamp: '18 mins ago',
    category: 'learner',
  },
  {
    id: 'act-2',
    title: 'Lesson booking rescheduled',
    description: 'Liam O’Connor moved session #6 to Thursday at 2:30 PM.',
    timestamp: '1 hour ago',
    category: 'booking',
  },
  {
    id: 'act-3',
    title: 'Payment recorded',
    description: 'Received $450 installment from Sophia Chen via card.',
    timestamp: '2 hours ago',
    category: 'payment',
  },
  {
    id: 'act-4',
    title: 'Vehicle inspection logged',
    description: 'Toyota Corolla (FG-104) passed routine dual-control check.',
    timestamp: '4 hours ago',
    category: 'vehicle',
  },
];

export const ADMIN_UPCOMING_LESSONS: UpcomingLessonItem[] = [
  {
    id: 'les-1',
    time: '02:00 PM',
    learnerName: 'Sophia Chen',
    instructorName: 'David Miller',
    vehicleLabel: 'Honda Civic · FG-102',
    lessonType: 'Highway & Merging',
    status: 'Confirmed',
  },
  {
    id: 'les-2',
    time: '03:15 PM',
    learnerName: 'Liam O’Connor',
    instructorName: 'Hannah Brooks',
    vehicleLabel: 'Toyota Corolla · FG-104',
    lessonType: 'Parallel Parking Prep',
    status: 'Confirmed',
  },
  {
    id: 'les-3',
    time: '04:30 PM',
    learnerName: 'Amara Patel',
    instructorName: 'David Miller',
    vehicleLabel: 'Mazda 3 · FG-107',
    lessonType: 'Initial Assessment',
    status: 'Pending',
  },
  {
    id: 'les-4',
    time: '05:30 PM',
    learnerName: 'Ethan Alvarez',
    instructorName: 'Hannah Brooks',
    vehicleLabel: 'Toyota Corolla · FG-104',
    lessonType: 'Mock Road Test',
    status: 'Confirmed',
  },
];

export const ADMIN_ALERTS: AlertItem[] = [
  {
    id: 'alrt-1',
    title: 'Vehicle service due soon',
    description: 'Hyundai i30 (FG-109) reaches 60,000 km inspection in 3 days.',
    severity: 'warning',
  },
  {
    id: 'alrt-2',
    title: 'Overdue invoice follow-up',
    description: '3 learner invoices are more than 7 days past their due date.',
    severity: 'urgent',
  },
  {
    id: 'alrt-3',
    title: 'Instructor permit renewal',
    description: 'Carlos Mendez’s instructor accreditation expires on Jan 15.',
    severity: 'info',
  },
];
