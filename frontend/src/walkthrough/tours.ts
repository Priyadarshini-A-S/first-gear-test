// Guided walkthrough content. Steps anchor to `data-tour="..."` attributes.
// A missing anchor (e.g. sidebar on mobile) falls back to a centred popover.
import type { Role } from '../types/auth';

export interface TourStep {
  element?: string; // data-tour value
  title: string;
  description: string;
}

export interface Tour {
  id: string;
  title: string;
  steps: TourStep[];
}

const nav = (key: string) => `nav-${key}`;

/** First-login tours, one per role, shown on the dashboard. */
export const WELCOME_TOURS: Record<Role, Tour> = {
  admin: {
    id: 'admin-welcome',
    title: 'Welcome to FirstGear',
    steps: [
      { title: 'Welcome to FirstGear', description: 'A two-minute tour of the main areas. You can close it at any time and replay it later from Help & Guides or Settings.' },
      { element: 'dashboard-stats', title: 'Live overview', description: 'Learners, today’s lessons, collections and fleet status, calculated from the database every time you open the dashboard.' },
      { element: nav('learners'), title: 'Learners', description: 'Register learners, enrol them in courses, check balances and update their licence application status.' },
      { element: nav('bookings'), title: 'Lessons & Scheduling', description: 'Schedule lessons. The system blocks double-booking of a learner, instructor or vehicle.' },
      { element: nav('payments'), title: 'Payments', description: 'Record desk payments, follow outstanding balances, issue refunds and download receipts.' },
      { element: nav('intelligence'), title: 'FirstGear Intelligence', description: 'Instructor performance analytics with an evidence check, so instructors aren’t ranked on thin data.' },
      { element: nav('help'), title: 'Help is always here', description: 'Each page has a short guide. Look for the ? icons next to fields and the “Guide” button at the top of the page.' },
    ],
  },
  staff: {
    id: 'staff-welcome',
    title: 'Welcome to FirstGear',
    steps: [
      { title: 'Welcome to FirstGear', description: 'A quick tour of the front-desk tools. Close it any time; replay it from Help & Guides.' },
      { element: 'dashboard-stats', title: 'Today at a glance', description: 'Lessons today, money collected this month and fleet availability.' },
      { element: 'action-register-learner', title: 'Register learners', description: 'Create a learner, enrol them in a course and assign an instructor in one form.' },
      { element: nav('bookings'), title: 'Schedule lessons', description: 'Book lessons with automatic checks for clashes.' },
      { element: nav('payments'), title: 'Take payments', description: 'Record cash, card or UPI payments at the desk. Each one gets a receipt.' },
      { element: nav('help'), title: 'Need help?', description: 'Help & Guides explains every page and lets you replay this tour.' },
    ],
  },
  instructor: {
    id: 'instructor-welcome',
    title: 'Welcome, instructor',
    steps: [
      { title: 'Welcome to FirstGear', description: 'Here’s where to find your lessons, learners and performance. Close this any time.' },
      { element: 'dashboard-stats', title: 'Your day', description: 'Today’s lessons, upcoming lessons and your learner rating.' },
      { element: nav('my-bookings'), title: 'My Lessons', description: 'Once a lesson starts, mark it completed (with feedback and skill scores) or record that the learner was absent.' },
      { element: nav('lesson-records'), title: 'Lesson Records', description: 'Add or edit notes and skill assessments for completed lessons. Learners see your feedback.' },
      { element: nav('my-performance'), title: 'My Performance', description: 'Your FirstGear Intelligence score, learner feedback and trends compared with anonymous school averages.' },
    ],
  },
  learner: {
    id: 'learner-welcome',
    title: 'Welcome to FirstGear',
    steps: [
      { title: 'Welcome!', description: 'A quick look around your learner portal. You can close this at any time.' },
      { element: 'dashboard-stats', title: 'At a glance', description: 'Your next lesson, outstanding balance and licence application status.' },
      { element: nav('my-bookings'), title: 'My Lessons', description: 'Upcoming, completed and cancelled lessons with your instructor, vehicle and feedback.' },
      { element: nav('my-progress'), title: 'My Progress', description: 'How your skills have improved, based on your instructors’ assessments.' },
      { element: nav('payments'), title: 'Payments', description: 'Pay your course fee online (in full or in parts) and download receipts.' },
      { element: nav('licence-details'), title: 'Licence Status', description: 'Check whether your licence application is Not Applied, Applied, Approved or Rejected.' },
    ],
  },
};

/** First-visit page tours, keyed by route path. Each page tour also works as the page guide. */
export const PAGE_TOURS: Record<string, Partial<Record<Role, Tour>>> = {
  '/register': {
    admin: registerTour(),
    staff: registerTour(),
  },
  '/bookings': {
    admin: bookingsTour(),
    staff: bookingsTour(),
  },
  '/payments': {
    admin: officePaymentsTour(),
    staff: officePaymentsTour(),
    learner: {
      id: 'page:learner-payments',
      title: 'Paying your fees',
      steps: [
        { element: 'balance-summary', title: 'Your balance', description: 'What you still owe and what you have paid so far, across all your courses.' },
        { element: 'action-pay-online', title: 'Pay online', description: 'Pay by UPI or card. You can pay part of the balance. Your payment counts only after FirstGear confirms it with the payment gateway.' },
        { title: 'Receipts', description: 'Every successful payment has a downloadable PDF receipt in your payment history.' },
      ],
    },
  },
  '/learners': {
    admin: learnersTour(),
    staff: learnersTour(),
  },
  '/intelligence': {
    admin: {
      id: 'page:intelligence',
      title: 'FirstGear Intelligence',
      steps: [
        { element: 'intelligence-kpis', title: 'School-wide results', description: 'Lesson completion, learner ratings and licence approvals across the school.' },
        { element: 'intelligence-leaderboard', title: 'Leaderboard', description: 'Instructors are ranked only when there is enough evidence. Instructors without enough evidence are listed as Unranked, not placed at the bottom.' },
        { title: 'Details & methodology', description: 'Open an instructor to see the score breakdown, trends, feedback and recommendations. The methodology card explains every weight.' },
        { element: 'action-export-analytics', title: 'Export', description: 'Download the leaderboard as a CSV for reports.' },
      ],
    },
  },
  '/my-bookings': {
    instructor: {
      id: 'page:instructor-lessons',
      title: 'Updating lessons',
      steps: [
        { title: 'Your lessons', description: 'Upcoming lessons show the learner, vehicle and any office notes.' },
        { element: 'action-complete-lesson', title: 'Complete a lesson', description: 'After a lesson starts, mark it completed and add feedback and 1–5 skill scores. If the learner didn’t come, use “Learner absent” instead; absences don’t affect your completion rate.' },
      ],
    },
  },
};

function registerTour(): Tour {
  return {
    id: 'page:register',
    title: 'Enrolling a learner',
    steps: [
      { title: 'Register & enrol', description: 'Fill in the learner’s details. Learners must be at least 16.' },
      { element: 'register-course', title: 'Course and instructor', description: 'Choosing a course creates the enrollment and sets the fee they owe. Only instructors qualified for that vehicle type are listed.' },
      { element: 'register-submit', title: 'Sign-in details', description: 'If you leave the password blank, a temporary one is generated and shown once so you can pass it on.' },
    ],
  };
}

function bookingsTour(): Tour {
  return {
    id: 'page:bookings',
    title: 'Scheduling lessons',
    steps: [
      { element: 'action-schedule-lesson', title: 'Schedule a lesson', description: 'Choose a learner, then instructor, vehicle and time. The course’s lesson length is filled in automatically.' },
      { title: 'Automatic conflict checks', description: 'While you fill in the form, FirstGear checks that the learner, instructor and vehicle are all free. The server checks again before saving.' },
      { title: 'Changes and cancellations', description: 'Reschedule upcoming lessons or cancel them. Cancellations within 24 hours of the start are recorded as late.' },
    ],
  };
}

function officePaymentsTour(): Tour {
  return {
    id: 'page:office-payments',
    title: 'Recording payments',
    steps: [
      { element: 'payments-summary', title: 'Collections', description: 'Totals for all time and this month, what is still owed, and refunds.' },
      { element: 'action-record-payment', title: 'Record a desk payment', description: 'For cash, card machine or UPI QR payments taken at the office. Payments cannot exceed the outstanding balance, and double-clicks never create duplicates.' },
      { title: 'Balances, receipts and refunds', description: 'Use “Outstanding balances” to see who owes money. Successful payments have PDF receipts; Admins can refund them.' },
    ],
  };
}

function learnersTour(): Tour {
  return {
    id: 'page:learners',
    title: 'Managing learners',
    steps: [
      { element: 'action-register-learner', title: 'Register', description: 'Add a new learner and enrol them in one step.' },
      { title: 'Learner profile', description: 'Click “Open” on a learner to see enrollments and balances, edit details, enrol them in another course, or deactivate their account.' },
      { title: 'Licence status', description: 'Update the learner’s licence application status (Not Applied, Applied, Approved, Rejected) from their profile. The learner sees it straight away.' },
    ],
  };
}

export const PAGE_HELP: Record<string, string> = {
  '/dashboard': 'Your role’s overview with live figures.',
  '/learners': 'Search learners, open a profile to edit details, enrol in courses, see balances and set licence status.',
  '/register': 'Create a learner account, enrol them and assign a primary instructor.',
  '/learner-assignment': 'Give each learner a primary instructor; only qualified instructors are offered.',
  '/instructors': 'Instructor profiles and qualifications. LMV = car, MCWG = two-wheeler.',
  '/courses': 'Course fees, lesson counts and lesson length.',
  '/bookings': 'Schedule, reschedule and cancel lessons with automatic conflict checks.',
  '/leave-management': 'Leave requests and learner absence notices.',
  '/fleet/overview': 'Vehicles, availability, servicing and document expiry.',
  '/fleet/maintenance': 'Service and repair log; jobs in progress take a vehicle out of service.',
  '/fleet/documents': 'Insurance, registration, PUC, fitness and permit validity.',
  '/payments': 'Fees, balances, receipts and refunds.',
  '/intelligence': 'Instructor performance analytics with evidence checks.',
  '/settings': 'User accounts, your profile, password and walkthroughs.',
  '/my-bookings': 'Your lessons and their status.',
  '/my-learners': 'Learners you teach and their progress.',
  '/lesson-records': 'Feedback, notes and skill scores for completed lessons.',
  '/my-performance': 'Your performance analytics.',
  '/my-courses': 'Your courses and lesson progress.',
  '/my-progress': 'Skill scores and instructor notes over time.',
  '/licence-details': 'Your licence application status.',
  '/my-profile': 'Your details and password.',
};
