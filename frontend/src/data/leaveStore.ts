import { getTodayDateStr } from './fleetStore';
import type {
  EmployeeLeaveRequest,
  LearnerAbsenceRequest,
  LeaveStatus,
} from '../types/leave';

const EMP_LEAVE_KEY = 'firstgear_emp_leave_v1';
const LEARNER_ABSENCE_KEY = 'firstgear_learner_absence_v1';

function addDays(baseIso: string, days: number): string {
  const d = new Date(`${baseIso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function seedEmployeeLeaves(): EmployeeLeaveRequest[] {
  const today = getTodayDateStr();
  return [
    {
      id: 'LVE-101',
      requesterId: 'staff-1',
      requesterName: 'Marcus Vance',
      requesterEmail: 'staff@firstgear.com',
      requesterRole: 'Staff',
      fromDate: addDays(today, 3),
      toDate: addDays(today, 4),
      reason: 'Family medical appointment out of town.',
      status: 'Pending',
      createdDate: today,
      decisionHistory: [],
    },
    {
      id: 'LVE-102',
      requesterId: 'INS-201',
      requesterName: 'David Miller',
      requesterEmail: 'instructor@firstgear.com',
      requesterRole: 'Instructor',
      fromDate: addDays(today, 6),
      toDate: addDays(today, 7),
      reason: 'Attending regional defensive driving refresher workshop.',
      status: 'Pending',
      createdDate: addDays(today, -1),
      decisionHistory: [],
    },
    {
      id: 'LVE-103',
      requesterId: 'INS-202',
      requesterName: 'Hannah Brooks',
      requesterEmail: 'hannah.brooks@firstgear.com',
      requesterRole: 'Instructor',
      fromDate: addDays(today, -5),
      toDate: addDays(today, -4),
      reason: 'Personal family event.',
      status: 'Approved',
      createdDate: addDays(today, -8),
      decisionDate: addDays(today, -7),
      decisionBy: 'Elena Vance',
      decisionRemarks: 'Approved; lessons reassigned to Carlos Mendez.',
      decisionHistory: [
        {
          actorName: 'Elena Vance',
          actorRole: 'Admin',
          decision: 'Approved',
          remarks: 'Approved; lessons reassigned to Carlos Mendez.',
          timestamp: addDays(today, -7),
        },
      ],
    },
  ];
}

function seedLearnerAbsences(): LearnerAbsenceRequest[] {
  const today = getTodayDateStr();
  return [
    {
      id: 'ABS-201',
      learnerId: 'LRN-1001',
      learnerName: 'Sophia Chen',
      learnerEmail: 'learner@firstgear.com',
      assignedInstructorId: 'INS-201',
      assignedInstructorName: 'David Miller',
      fromDate: addDays(today, 2),
      toDate: addDays(today, 2),
      reason: 'University semester examination in the morning.',
      status: 'Pending',
      createdDate: today,
      decisionHistory: [],
    },
    {
      id: 'ABS-202',
      learnerId: 'LRN-1002',
      learnerName: "Liam O'Connor",
      learnerEmail: 'liam.oconnor@firstgear.com',
      assignedInstructorId: 'INS-201',
      assignedInstructorName: 'David Miller',
      fromDate: addDays(today, -3),
      toDate: addDays(today, -3),
      reason: 'Viral fever; unable to attend highway session.',
      status: 'Approved',
      createdDate: addDays(today, -4),
      instructorDecisionDate: addDays(today, -4),
      instructorRemarks: 'Get well soon; rescheduled practice slot.',
      decisionHistory: [
        {
          actorName: 'David Miller',
          actorRole: 'Instructor',
          decision: 'Approved',
          remarks: 'Get well soon; rescheduled practice slot.',
          timestamp: addDays(today, -4),
        },
      ],
    },
    {
      id: 'ABS-203',
      learnerId: 'LRN-1003',
      learnerName: 'Amara Patel',
      learnerEmail: 'amara.patel@firstgear.com',
      assignedInstructorId: 'INS-202',
      assignedInstructorName: 'Hannah Brooks',
      fromDate: addDays(today, 4),
      toDate: addDays(today, 5),
      reason: 'Out-of-station family travel.',
      status: 'Pending',
      createdDate: addDays(today, -1),
      decisionHistory: [],
    },
  ];
}

export function loadEmployeeLeaves(): EmployeeLeaveRequest[] {
  try {
    const raw = localStorage.getItem(EMP_LEAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as EmployeeLeaveRequest[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback
  }
  return seedEmployeeLeaves();
}

export function saveEmployeeLeaves(list: EmployeeLeaveRequest[]): void {
  try {
    localStorage.setItem(EMP_LEAVE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

export function loadLearnerAbsences(): LearnerAbsenceRequest[] {
  try {
    const raw = localStorage.getItem(LEARNER_ABSENCE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LearnerAbsenceRequest[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback
  }
  return seedLearnerAbsences();
}

export function saveLearnerAbsences(list: LearnerAbsenceRequest[]): void {
  try {
    localStorage.setItem(LEARNER_ABSENCE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

export function validateLeaveInput(params: {
  fromDate: string;
  toDate: string;
  reason: string;
  existingForPerson: Array<{
    fromDate: string;
    toDate: string;
    reason: string;
    status: LeaveStatus;
  }>;
}): string | null {
  if (!params.fromDate) return 'From Date is required.';
  if (!params.toDate) return 'To Date is required.';
  if (params.toDate < params.fromDate) {
    return 'To Date cannot be earlier than From Date.';
  }
  const cleanReason = params.reason.trim();
  if (!cleanReason) return 'Reason is required.';

  const duplicate = params.existingForPerson.some(
    (r) =>
      r.status !== 'Cancelled' &&
      r.fromDate === params.fromDate &&
      r.toDate === params.toDate &&
      r.reason.trim().toLowerCase() === cleanReason.toLowerCase()
  );
  if (duplicate) {
    return 'An identical request already exists for these dates.';
  }

  const overlapping = params.existingForPerson.find(
    (r) =>
      (r.status === 'Pending' || r.status === 'Approved') &&
      params.fromDate <= r.toDate &&
      params.toDate >= r.fromDate
  );
  if (overlapping) {
    return `Overlaps with an existing ${overlapping.status.toLowerCase()} request (${overlapping.fromDate} to ${overlapping.toDate}).`;
  }

  return null;
}

/**
 * Checks if an instructor has an Approved leave covering the requested lesson date.
 */
export function getApprovedInstructorLeaveForDate(
  instructorName: string,
  date: string
): EmployeeLeaveRequest | null {
  const list = loadEmployeeLeaves();
  const target = instructorName.trim().toLowerCase();
  return (
    list.find(
      (r) =>
        r.requesterRole === 'Instructor' &&
        r.status === 'Approved' &&
        r.requesterName.trim().toLowerCase() === target &&
        date >= r.fromDate &&
        date <= r.toDate
    ) || null
  );
}

/**
 * Checks if a learner has an Approved absence request covering the given date.
 */
export function getApprovedLearnerAbsenceForDate(
  learnerName: string,
  date: string
): LearnerAbsenceRequest | null {
  const list = loadLearnerAbsences();
  const target = learnerName.trim().toLowerCase();
  return (
    list.find(
      (r) =>
        r.status === 'Approved' &&
        r.learnerName.trim().toLowerCase() === target &&
        date >= r.fromDate &&
        date <= r.toDate
    ) || null
  );
}
