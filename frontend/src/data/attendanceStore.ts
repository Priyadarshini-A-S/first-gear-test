import { ROLES } from '../config/roles';
import { CSV_INSTRUCTOR_ATTENDANCE } from './csvAttendance';
import {
  CSV_BOOKINGS,
  CSV_COURSES,
  CSV_ENROLLMENTS,
  CSV_INSTRUCTORS,
  CSV_LEARNERS,
  CSV_USERS,
  CSV_VEHICLES,
} from './csvDataset';
import { MOCK_MANAGED_USERS } from './mockUsers';
import type {
  CourseHistoryItem,
  CourseSlotLearner,
  CourseSlotOption,
  EmployeeAttendanceRecord,
  EmployeeAttendanceStatus,
  EmployeeDirectoryEntry,
  LearnerAttendanceRecord,
  ScheduledLearnerSlot,
  SlotLearnerAttendanceRecord,
  SlotRemarksRecord,
} from '../types/attendance';

const EMP_STORAGE_KEY = 'firstgear_emp_attendance_v2';
const LEARNER_STORAGE_KEY = 'firstgear_learner_attendance_v2';
const SLOT_LEARNER_STORAGE_KEY = 'firstgear_slot_learner_attendance_v1';
const SLOT_REMARKS_STORAGE_KEY = 'firstgear_slot_remarks_v1';
const INSTRUCTOR_COURSES_KEY = 'firstgear_instructor_courses_v1';

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function shiftIsoDate(dateStr: string, deltaDays: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function calculateWorkingDuration(
  checkIn: string,
  checkOut: string
): string {
  if (!checkIn || !checkOut) return '—';
  const [h1, m1] = checkIn.split(':').map(Number);
  const [h2, m2] = checkOut.split(':').map(Number);
  if (
    Number.isNaN(h1) ||
    Number.isNaN(m1) ||
    Number.isNaN(h2) ||
    Number.isNaN(m2)
  ) {
    return '—';
  }
  const diff = h2 * 60 + m2 - (h1 * 60 + m1);
  if (diff <= 0) return '—';
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  return `${hours}h ${mins}m`;
}

const COURSE_NAMES_ORDER = [
  'Two-Wheeler',
  'Car Learner',
  'Car + Licence',
  'Refresher',
];

function deriveInstructorCourses(instructorId: string, index: number): string[] {
  const bookings = CSV_BOOKINGS.filter((b) => b.instructor_id === instructorId);
  for (const b of bookings) {
    const enr = CSV_ENROLLMENTS.find((e) => e.learner_id === b.learner_id);
    if (enr) {
      const course = CSV_COURSES.find((c) => c.id === enr.course_id);
      if (course) return [course.name];
    }
  }
  return [COURSE_NAMES_ORDER[index % COURSE_NAMES_ORDER.length]];
}

export function getEmployeeDirectory(): EmployeeDirectoryEntry[] {
  const overrides = loadInstructorCourseOverrides();
  const instructors: EmployeeDirectoryEntry[] = CSV_INSTRUCTORS.map(
    (ins, idx) => {
      const user = CSV_USERS.find((u) => u.id === ins.user_id);
      const emailKey = (user?.email || '').trim().toLowerCase();
      const customCourses =
        overrides[ins.id] || (emailKey ? overrides[emailKey] : undefined);
      return {
        id: ins.id,
        code: `INS-${String(idx + 1).padStart(2, '0')}`,
        name: user?.name || ins.id,
        type: 'Instructor',
        courses:
          customCourses && customCourses.length > 0
            ? customCourses
            : deriveInstructorCourses(ins.id, idx),
      };
    }
  );

  const staff: EmployeeDirectoryEntry[] = MOCK_MANAGED_USERS.filter(
    (u) => u.role === ROLES.STAFF
  ).map((u, idx) => ({
    id: u.id,
    code: `STF-${String(idx + 1).padStart(2, '0')}`,
    name: u.name,
    type: 'Staff',
    courses: [],
  }));

  return [...instructors, ...staff];
}

function mapCsvEmpStatus(status: string): EmployeeAttendanceStatus {
  if (status === 'LEAVE') return 'ON_LEAVE';
  if (status === 'HALF_DAY') return 'HALF_DAY';
  if (status === 'ABSENT') return 'ABSENT';
  return 'PRESENT';
}

function seedEmployeeAttendance(): EmployeeAttendanceRecord[] {
  const directory = getEmployeeDirectory();
  const nameMap = new Map(directory.map((e) => [e.id, e.name]));

  return CSV_INSTRUCTOR_ATTENDANCE.map((r) => ({
    id: r.id,
    employeeId: r.instructor_id,
    employeeName: nameMap.get(r.instructor_id) || 'Instructor',
    employeeType: 'Instructor',
    attendanceDate: r.attendance_date,
    status: mapCsvEmpStatus(r.status),
    checkIn: r.check_in ? r.check_in.slice(0, 5) : '',
    checkOut: r.check_out ? r.check_out.slice(0, 5) : '',
    remarks: '',
    auditTrail: [],
  }));
}

export function loadEmployeeAttendance(): EmployeeAttendanceRecord[] {
  try {
    const raw = localStorage.getItem(EMP_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as EmployeeAttendanceRecord[];
  } catch {
    // Fallback to CSV seed
  }
  return seedEmployeeAttendance();
}

export function saveEmployeeAttendance(
  records: EmployeeAttendanceRecord[]
): void {
  try {
    localStorage.setItem(EMP_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

export function toggleEmployeeCheckboxStatus(
  records: EmployeeAttendanceRecord[],
  employee: EmployeeDirectoryEntry,
  date: string,
  targetStatus: 'PRESENT' | 'ABSENT',
  updatedBy: string
): EmployeeAttendanceRecord[] {
  const existing = records.find(
    (r) => r.employeeId === employee.id && r.attendanceDate === date
  );

  // Clicking the already-active status clears it back to unmarked
  if (existing && existing.status === targetStatus) {
    const next = records.filter((r) => r.id !== existing.id);
    saveEmployeeAttendance(next);
    return next;
  }

  const nowIso = new Date().toISOString();
  let next: EmployeeAttendanceRecord[];

  if (existing) {
    const updated: EmployeeAttendanceRecord = {
      ...existing,
      status: targetStatus,
      checkIn: targetStatus === 'PRESENT' ? existing.checkIn || '09:00' : '',
      checkOut: targetStatus === 'PRESENT' ? existing.checkOut || '17:00' : '',
      auditTrail: [
        ...existing.auditTrail,
        {
          updatedAt: nowIso,
          updatedBy,
          summary: `Marked ${targetStatus}`,
        },
      ],
    };
    next = records.map((r) => (r.id === existing.id ? updated : r));
  } else {
    const created: EmployeeAttendanceRecord = {
      id: `EMP-ATT-${Date.now()}-${employee.id.slice(0, 6)}`,
      employeeId: employee.id,
      employeeName: employee.name,
      employeeType: employee.type,
      attendanceDate: date,
      status: targetStatus,
      checkIn: targetStatus === 'PRESENT' ? '09:00' : '',
      checkOut: targetStatus === 'PRESENT' ? '17:00' : '',
      remarks: '',
      auditTrail: [
        {
          updatedAt: nowIso,
          updatedBy,
          summary: `Marked ${targetStatus}`,
        },
      ],
    };
    next = [created, ...records];
  }

  saveEmployeeAttendance(next);
  return next;
}

export function loadLearnerAttendance(): LearnerAttendanceRecord[] {
  try {
    const raw = localStorage.getItem(LEARNER_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as LearnerAttendanceRecord[];
  } catch {
    // Fallback to empty
  }
  return [];
}

export function saveLearnerAttendance(records: LearnerAttendanceRecord[]): void {
  try {
    localStorage.setItem(LEARNER_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

export function getInstructorScheduledSlotsForDate(
  instructorId: string,
  date: string
): ScheduledLearnerSlot[] {
  const today = getTodayIsoDate();

  let matching = CSV_BOOKINGS.filter(
    (b) =>
      b.instructor_id === instructorId &&
      b.start_at.slice(0, 10) === date &&
      (b.status === 'SCHEDULED' || b.status === 'COMPLETED')
  );

  if (matching.length === 0 && date === today) {
    matching = CSV_BOOKINGS.filter(
      (b) => b.instructor_id === instructorId && b.status === 'SCHEDULED'
    ).slice(0, 6);
  }

  return matching
    .map((b) => {
      const learner = CSV_LEARNERS.find((l) => l.id === b.learner_id);
      const learnerUser = learner
        ? CSV_USERS.find((u) => u.id === learner.user_id)
        : null;
      const enrollment = CSV_ENROLLMENTS.find(
        (e) => e.learner_id === b.learner_id
      );
      const course = enrollment
        ? CSV_COURSES.find((c) => c.id === enrollment.course_id)
        : null;
      const vehicle = CSV_VEHICLES.find((v) => v.id === b.vehicle_id);

      const startTime = b.start_at.slice(11, 16);
      const endTime = b.end_at.slice(11, 16);

      return {
        bookingId: b.id,
        learnerId: b.learner_id,
        learnerName: learnerUser?.name || 'Learner',
        instructorId,
        courseName: course?.name || 'Driving Course',
        lessonTime: `${startTime}–${endTime}`,
        vehicleLabel: vehicle
          ? `${vehicle.model} (${vehicle.registration_number})`
          : 'Not assigned',
        attendanceDate: date,
      };
    })
    .sort((a, b) => a.lessonTime.localeCompare(b.lessonTime));
}

const COURSE_SUMMARIES: Record<
  string,
  { priceLabel: string; summary: string }
> = {
  'Two-Wheeler': {
    priceLabel: '₹3,500',
    summary: '10 riding lessons of 30 minutes on a scooter and a road signs class',
  },
  'Car Learner': {
    priceLabel: '₹7,500',
    summary:
      '20 driving lessons of 45 minutes in a dual-control car, with pick-up from home, theory classes and 4 simulator sessions',
  },
  'Car + Licence': {
    priceLabel: '₹10,500',
    summary:
      'Everything in Car Learner, plus help with licence forms, an RTO test booking and the school car on test day',
  },
  Refresher: {
    priceLabel: '₹700 / lesson',
    summary: 'One-hour lesson for licence holders who want their confidence back',
  },
};

export function getCourseHistoryList(): CourseHistoryItem[] {
  return CSV_COURSES.map((c) => {
    const meta = COURSE_SUMMARIES[c.name] || {
      priceLabel: `₹${c.price.toLocaleString('en-IN')}`,
      summary: `${c.total_lessons} lessons of ${c.lesson_duration} minutes`,
    };
    return {
      id: c.id,
      name: c.name,
      priceLabel: meta.priceLabel,
      totalLessons: c.total_lessons,
      lessonDurationMins: c.lesson_duration,
      summary: meta.summary,
    };
  });
}

function formatMinutesAsTime(totalMins: number): string {
  const h = Math.floor(totalMins / 60) % 24;
  const m = totalMins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Generates lesson slots strictly for the selected course (referring to its
 * total_lessons and lesson_duration) and assigns learners enrolled in that course
 * (and/or booked with the instructor) to those slots.
 */
export function getSlotsForCourse(
  instructorId: string,
  course: CourseHistoryItem
): CourseSlotOption[] {
  // Learners enrolled in this specific course
  const enrolledLearnerIds = new Set(
    CSV_ENROLLMENTS.filter((e) => e.course_id === course.id).map(
      (e) => e.learner_id
    )
  );

  // Instructor bookings for learners in this course
  const instructorBookings = CSV_BOOKINGS.filter(
    (b) =>
      b.instructor_id === instructorId && enrolledLearnerIds.has(b.learner_id)
  );

  const learnerPoolMap = new Map<string, CourseSlotLearner>();

  for (const b of instructorBookings) {
    if (learnerPoolMap.has(b.learner_id)) continue;
    const learner = CSV_LEARNERS.find((l) => l.id === b.learner_id);
    const learnerUser = learner
      ? CSV_USERS.find((u) => u.id === learner.user_id)
      : null;
    const vehicle = CSV_VEHICLES.find((v) => v.id === b.vehicle_id);
    learnerPoolMap.set(b.learner_id, {
      learnerId: b.learner_id,
      learnerCode: `LRN-${b.learner_id.slice(0, 5).toUpperCase()}`,
      learnerName: learnerUser?.name || 'Learner',
      bookingId: b.id,
      vehicleLabel: vehicle
        ? `${vehicle.model} (${vehicle.registration_number})`
        : 'Assigned Vehicle',
    });
  }

  // If the instructor has few direct bookings for this course, include enrolled course learners
  if (learnerPoolMap.size === 0) {
    for (const learnerId of enrolledLearnerIds) {
      if (learnerPoolMap.size >= 8) break;
      const learner = CSV_LEARNERS.find((l) => l.id === learnerId);
      const learnerUser = learner
        ? CSV_USERS.find((u) => u.id === learner.user_id)
        : null;
      if (!learnerUser) continue;
      learnerPoolMap.set(learnerId, {
        learnerId,
        learnerCode: `LRN-${learnerId.slice(0, 5).toUpperCase()}`,
        learnerName: learnerUser.name,
        bookingId: `BK-${course.id.slice(0, 4)}-${learnerId.slice(0, 4)}`,
        vehicleLabel: 'School Training Vehicle',
      });
    }
  }

  const pool = Array.from(learnerPoolMap.values());
  const slots: CourseSlotOption[] = [];
  const startMinuteBase = 8 * 60; // 08:00 AM

  for (let i = 0; i < course.totalLessons; i += 1) {
    const lessonNum = i + 1;
    // Rotate start times neatly across training day (08:00 to 17:00)
    const slotStartMins = startMinuteBase + ((i * 60) % (9 * 60));
    const slotEndMins = slotStartMins + course.lessonDurationMins;
    const timeRange = `${formatMinutesAsTime(
      slotStartMins
    )} – ${formatMinutesAsTime(slotEndMins)}`;

    // Distribute learners across slots cleanly (each slot has deterministic subset)
    const slotLearners =
      pool.length === 0
        ? []
        : pool.filter((_, idx) => idx % Math.min(pool.length, 3) === i % Math.min(pool.length, 3));

    slots.push({
      slotId: `${course.id}-lesson-${lessonNum}`,
      lessonNumber: lessonNum,
      label: `Slot ${lessonNum}`,
      timeRange,
      courseId: course.id,
      courseName: course.name,
      learners: slotLearners.length > 0 ? slotLearners : pool.slice(0, 3),
    });
  }

  return slots;
}

export function loadSlotLearnerAttendance(): SlotLearnerAttendanceRecord[] {
  try {
    const raw = localStorage.getItem(SLOT_LEARNER_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as SlotLearnerAttendanceRecord[];
  } catch {
    // Ignore storage errors
  }
  return [];
}

export function saveSlotLearnerAttendance(
  records: SlotLearnerAttendanceRecord[]
): void {
  try {
    localStorage.setItem(SLOT_LEARNER_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage errors
  }
}

export function toggleSlotLearnerCheckboxStatus(
  records: SlotLearnerAttendanceRecord[],
  params: {
    date: string;
    courseId: string;
    courseName: string;
    slotId: string;
    slotLabel: string;
    learnerId: string;
    learnerName: string;
    instructorId: string;
    targetStatus: 'PRESENT' | 'ABSENT';
  }
): SlotLearnerAttendanceRecord[] {
  const existing = records.find(
    (r) =>
      r.date === params.date &&
      r.courseId === params.courseId &&
      r.slotId === params.slotId &&
      r.learnerId === params.learnerId
  );

  if (existing && existing.status === params.targetStatus) {
    const next = records.filter((r) => r.id !== existing.id);
    saveSlotLearnerAttendance(next);
    return next;
  }

  let next: SlotLearnerAttendanceRecord[];
  if (existing) {
    next = records.map((r) =>
      r.id === existing.id ? { ...r, status: params.targetStatus } : r
    );
  } else {
    const created: SlotLearnerAttendanceRecord = {
      id: `SLT-${Date.now()}-${params.learnerId.slice(0, 6)}`,
      date: params.date,
      courseId: params.courseId,
      courseName: params.courseName,
      slotId: params.slotId,
      slotLabel: params.slotLabel,
      learnerId: params.learnerId,
      learnerName: params.learnerName,
      instructorId: params.instructorId,
      status: params.targetStatus,
    };
    next = [created, ...records];
  }

  saveSlotLearnerAttendance(next);
  return next;
}

export function loadSlotRemarks(): SlotRemarksRecord[] {
  try {
    const raw = localStorage.getItem(SLOT_REMARKS_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as SlotRemarksRecord[];
  } catch {
    // Ignore storage errors
  }
  return [];
}

export function saveSlotRemarks(records: SlotRemarksRecord[]): void {
  try {
    localStorage.setItem(SLOT_REMARKS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage errors
  }
}

export function upsertSlotRemarks(
  records: SlotRemarksRecord[],
  params: {
    date: string;
    courseId: string;
    slotId: string;
    instructorId: string;
    remarks: string;
  }
): SlotRemarksRecord[] {
  const existing = records.find(
    (r) =>
      r.date === params.date &&
      r.courseId === params.courseId &&
      r.slotId === params.slotId
  );
  const nowIso = new Date().toISOString();
  let next: SlotRemarksRecord[];

  if (existing) {
    next = records.map((r) =>
      r.id === existing.id
        ? { ...r, remarks: params.remarks, updatedAt: nowIso }
        : r
    );
  } else {
    const created: SlotRemarksRecord = {
      id: `RMK-${Date.now()}`,
      date: params.date,
      courseId: params.courseId,
      slotId: params.slotId,
      instructorId: params.instructorId,
      remarks: params.remarks,
      updatedAt: nowIso,
    };
    next = [created, ...records];
  }

  saveSlotRemarks(next);
  return next;
}

export function loadInstructorCourseOverrides(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(INSTRUCTOR_COURSES_KEY);
    if (raw) return JSON.parse(raw) as Record<string, string[]>;
  } catch {
    // Ignore storage errors
  }
  return {};
}

export function saveInstructorAssignedCourses(
  instructorId: string,
  email: string,
  courses: string[]
): void {
  const map = loadInstructorCourseOverrides();
  if (instructorId) map[instructorId] = courses;
  if (email) map[email.trim().toLowerCase()] = courses;
  try {
    localStorage.setItem(INSTRUCTOR_COURSES_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function getInstructorAssignedCourseNames(
  instructorId?: string,
  email?: string
): string[] | null {
  const map = loadInstructorCourseOverrides();
  if (email) {
    const byEmail = map[email.trim().toLowerCase()];
    if (Array.isArray(byEmail) && byEmail.length > 0) return [byEmail[0]];
  }
  if (instructorId) {
    const byId = map[instructorId];
    if (Array.isArray(byId) && byId.length > 0) return [byId[0]];
  }
  return null;
}
