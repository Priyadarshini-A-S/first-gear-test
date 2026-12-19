export type EmployeeType = 'Instructor' | 'Staff';

export type EmployeeAttendanceStatus =
  | 'PRESENT'
  | 'ABSENT'
  | 'LATE'
  | 'HALF_DAY'
  | 'ON_LEAVE';

export interface AttendanceAuditEntry {
  updatedAt: string;
  updatedBy: string;
  summary: string;
}

export interface EmployeeAttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeType: EmployeeType;
  attendanceDate: string;
  status: EmployeeAttendanceStatus;
  checkIn: string;
  checkOut: string;
  remarks?: string;
  auditTrail: AttendanceAuditEntry[];
}

export interface EmployeeDirectoryEntry {
  id: string;
  code: string;
  name: string;
  type: EmployeeType;
  courses: string[];
}

export interface HolidayEntry {
  date: string;
  name: string;
  type: string;
  description?: string;
}

export type LearnerAttendanceStatus =
  | 'PRESENT'
  | 'ABSENT'
  | 'LATE'
  | 'NOT_MARKED';

export interface LearnerAttendanceRecord {
  id: string;
  bookingId: string;
  learnerId: string;
  learnerName: string;
  instructorId: string;
  courseName: string;
  lessonTime: string;
  vehicleLabel: string;
  attendanceDate: string;
  status: Exclude<LearnerAttendanceStatus, 'NOT_MARKED'>;
  checkInTime: string;
  remarks?: string;
}

export interface ScheduledLearnerSlot {
  bookingId: string;
  learnerId: string;
  learnerName: string;
  instructorId: string;
  courseName: string;
  lessonTime: string;
  vehicleLabel: string;
  attendanceDate: string;
}

export interface CourseHistoryItem {
  id: string;
  name: string;
  priceLabel: string;
  totalLessons: number;
  lessonDurationMins: number;
  summary: string;
}

export interface CourseSlotLearner {
  learnerId: string;
  learnerCode: string;
  learnerName: string;
  bookingId: string;
  vehicleLabel: string;
}

export interface CourseSlotOption {
  slotId: string;
  lessonNumber: number;
  label: string;
  timeRange: string;
  courseId: string;
  courseName: string;
  learners: CourseSlotLearner[];
}

export interface SlotLearnerAttendanceRecord {
  id: string;
  date: string;
  courseId: string;
  courseName: string;
  slotId: string;
  slotLabel: string;
  learnerId: string;
  learnerName: string;
  instructorId: string;
  status: 'PRESENT' | 'ABSENT';
}

export interface SlotRemarksRecord {
  id: string;
  date: string;
  courseId: string;
  slotId: string;
  instructorId: string;
  remarks: string;
  updatedAt: string;
}
