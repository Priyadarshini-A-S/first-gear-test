import {
  CSV_BOOKINGS,
  CSV_COURSES,
  CSV_ENROLLMENTS,
  CSV_INSTRUCTORS,
  CSV_LEARNERS,
  CSV_LESSON_RECORDS,
  CSV_LICENCES,
  CSV_PAYMENTS,
  CSV_USERS,
  CSV_VEHICLES,
} from './csvDataset';
import {
  CSV_BOOKING_ACTUAL_TIMES,
  CSV_INSTRUCTOR_ATTENDANCE,
} from './csvAttendance';
import type {
  CsvBooking,
  CsvBookingActualTime,
  CsvCourse,
  CsvEnrollment,
  CsvInstructor,
  CsvInstructorAttendance,
  CsvLearner,
  CsvLessonRecord,
  CsvLicence,
  CsvPayment,
  CsvUser,
  CsvVehicle,
} from '../types/csv';

export const LESSON_RECORDS_STORAGE_KEY = 'firstgear_lesson_records_v1';
export const EXTRA_USERS_STORAGE_KEY = 'firstgear_extra_csv_users_v1';
export const EXTRA_LEARNERS_STORAGE_KEY = 'firstgear_extra_csv_learners_v1';
export const EXTRA_INSTRUCTORS_STORAGE_KEY = 'firstgear_extra_csv_instructors_v1';

function readExtraList<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function saveExtraList<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage errors in mock mode
  }
}

export function getAllCsvUsers(): CsvUser[] {
  return [...CSV_USERS, ...readExtraList<CsvUser>(EXTRA_USERS_STORAGE_KEY)];
}

export function getAllCsvLearners(): CsvLearner[] {
  return [
    ...CSV_LEARNERS,
    ...readExtraList<CsvLearner>(EXTRA_LEARNERS_STORAGE_KEY),
  ];
}

export function getAllCsvInstructors(): CsvInstructor[] {
  return [
    ...CSV_INSTRUCTORS,
    ...readExtraList<CsvInstructor>(EXTRA_INSTRUCTORS_STORAGE_KEY),
  ];
}

export function appendRegisteredLearnerRecords(
  user: CsvUser,
  learner: CsvLearner
): void {
  const users = readExtraList<CsvUser>(EXTRA_USERS_STORAGE_KEY);
  const learners = readExtraList<CsvLearner>(EXTRA_LEARNERS_STORAGE_KEY);
  saveExtraList(EXTRA_USERS_STORAGE_KEY, [...users, user]);
  saveExtraList(EXTRA_LEARNERS_STORAGE_KEY, [...learners, learner]);
}

export function appendAdminCreatedInstructorRecords(
  user: CsvUser,
  instructor: CsvInstructor
): void {
  const users = readExtraList<CsvUser>(EXTRA_USERS_STORAGE_KEY);
  const instructors = readExtraList<CsvInstructor>(
    EXTRA_INSTRUCTORS_STORAGE_KEY
  );
  saveExtraList(EXTRA_USERS_STORAGE_KEY, [...users, user]);
  saveExtraList(EXTRA_INSTRUCTORS_STORAGE_KEY, [...instructors, instructor]);
}

export function readStoredLessonRecords(): CsvLessonRecord[] {
  try {
    const raw = localStorage.getItem(LESSON_RECORDS_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as CsvLessonRecord[];
    }
  } catch {
    // Fallback to seed data
  }
  return CSV_LESSON_RECORDS;
}

export function saveStoredLessonRecords(records: CsvLessonRecord[]): void {
  try {
    localStorage.setItem(LESSON_RECORDS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors in mock mode
  }
}

export function formatIsoDate(iso: string): string {
  return iso ? iso.slice(0, 10) : '—';
}

export function formatIsoTime(iso: string): string {
  if (!iso || iso.length < 16) return '—';
  return iso.slice(11, 16);
}

export function getUserById(userId: string): CsvUser | null {
  return getAllCsvUsers().find((u) => u.id === userId) ?? null;
}

export function getInstructorByUserId(userId: string): CsvInstructor | null {
  return getAllCsvInstructors().find((i) => i.user_id === userId) ?? null;
}

export function getLearnerByUserId(userId: string): CsvLearner | null {
  return getAllCsvLearners().find((l) => l.user_id === userId) ?? null;
}

export function getVehicleById(vehicleId: string): CsvVehicle | null {
  return CSV_VEHICLES.find((v) => v.id === vehicleId) ?? null;
}

export function getCourseById(courseId: string): CsvCourse | null {
  return CSV_COURSES.find((c) => c.id === courseId) ?? null;
}

export interface JoinedInstructorBooking {
  booking: CsvBooking;
  learner: CsvLearner | null;
  learnerUser: CsvUser | null;
  vehicle: CsvVehicle | null;
  date: string;
  startTime: string;
  endTime: string;
}

export function getBookingsForInstructor(
  instructorId: string
): JoinedInstructorBooking[] {
  return CSV_BOOKINGS.filter((b) => b.instructor_id === instructorId)
    .map((booking) => {
      const learner =
        CSV_LEARNERS.find((l) => l.id === booking.learner_id) ?? null;
      const learnerUser = learner ? getUserById(learner.user_id) : null;
      const vehicle = getVehicleById(booking.vehicle_id);
      return {
        booking,
        learner,
        learnerUser,
        vehicle,
        date: formatIsoDate(booking.start_at),
        startTime: formatIsoTime(booking.start_at),
        endTime: formatIsoTime(booking.end_at),
      };
    })
    .sort((a, b) => b.booking.start_at.localeCompare(a.booking.start_at));
}

export interface JoinedInstructorLearner {
  learner: CsvLearner;
  user: CsvUser | null;
  enrollments: {
    enrollment: CsvEnrollment;
    course: CsvCourse | null;
  }[];
}

export function getLearnersForInstructor(
  instructorId: string
): JoinedInstructorLearner[] {
  const learnerIds = Array.from(
    new Set(
      CSV_BOOKINGS.filter((b) => b.instructor_id === instructorId).map(
        (b) => b.learner_id
      )
    )
  );

  return learnerIds
    .map((learnerId) => {
      const learner = CSV_LEARNERS.find((l) => l.id === learnerId);
      if (!learner) return null;
      const user = getUserById(learner.user_id);
      const enrollments = CSV_ENROLLMENTS.filter(
        (e) => e.learner_id === learnerId
      ).map((enrollment) => ({
        enrollment,
        course: getCourseById(enrollment.course_id),
      }));
      return { learner, user, enrollments };
    })
    .filter((item): item is JoinedInstructorLearner => item !== null);
}

export interface JoinedLearnerBooking {
  booking: CsvBooking;
  instructor: CsvInstructor | null;
  instructorUser: CsvUser | null;
  vehicle: CsvVehicle | null;
  date: string;
  startTime: string;
  endTime: string;
}

export function getBookingsForLearner(
  learnerId: string
): JoinedLearnerBooking[] {
  return CSV_BOOKINGS.filter((b) => b.learner_id === learnerId)
    .map((booking) => {
      const instructor =
        CSV_INSTRUCTORS.find((i) => i.id === booking.instructor_id) ?? null;
      const instructorUser = instructor
        ? getUserById(instructor.user_id)
        : null;
      const vehicle = getVehicleById(booking.vehicle_id);
      return {
        booking,
        instructor,
        instructorUser,
        vehicle,
        date: formatIsoDate(booking.start_at),
        startTime: formatIsoTime(booking.start_at),
        endTime: formatIsoTime(booking.end_at),
      };
    })
    .sort((a, b) => b.booking.start_at.localeCompare(a.booking.start_at));
}

export interface JoinedLearnerEnrollment {
  enrollment: CsvEnrollment;
  course: CsvCourse | null;
  remainingLessons: number;
}

export function getEnrollmentsForLearner(
  learnerId: string
): JoinedLearnerEnrollment[] {
  return CSV_ENROLLMENTS.filter((e) => e.learner_id === learnerId).map(
    (enrollment) => ({
      enrollment,
      course: getCourseById(enrollment.course_id),
      remainingLessons: Math.max(
        enrollment.total_lessons - enrollment.completed_lessons,
        0
      ),
    })
  );
}

export interface JoinedLearnerLessonRecord {
  record: CsvLessonRecord;
  booking: CsvBooking | null;
  instructorUser: CsvUser | null;
  date: string;
}

export function getLessonRecordsForLearner(
  learnerId: string,
  allRecords: CsvLessonRecord[]
): JoinedLearnerLessonRecord[] {
  const learnerBookings = CSV_BOOKINGS.filter(
    (b) => b.learner_id === learnerId
  );
  const bookingMap = new Map(learnerBookings.map((b) => [b.id, b]));

  return allRecords
    .filter((r) => bookingMap.has(r.booking_id))
    .map((record) => {
      const booking = bookingMap.get(record.booking_id) ?? null;
      const instructor = CSV_INSTRUCTORS.find(
        (i) => i.id === record.instructor_id
      );
      const instructorUser = instructor
        ? getUserById(instructor.user_id)
        : null;
      return {
        record,
        booking,
        instructorUser,
        date: booking ? formatIsoDate(booking.start_at) : '—',
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export interface JoinedLearnerPayment {
  payment: CsvPayment;
  enrollment: CsvEnrollment | null;
  course: CsvCourse | null;
}

export function getPaymentsForLearner(learnerId: string): JoinedLearnerPayment[] {
  return CSV_PAYMENTS.filter((p) => p.learner_id === learnerId)
    .map((payment) => {
      const enrollment =
        CSV_ENROLLMENTS.find((e) => e.id === payment.enrollment_id) ?? null;
      const course = enrollment ? getCourseById(enrollment.course_id) : null;
      return { payment, enrollment, course };
    })
    .sort((a, b) =>
      b.payment.payment_date.localeCompare(a.payment.payment_date)
    );
}

export function getLicencesForLearner(learnerId: string): CsvLicence[] {
  return CSV_LICENCES.filter((l) => l.learner_id === learnerId);
}

export const INSTRUCTOR_ATTENDANCE_STORAGE_KEY =
  'firstgear_instructor_attendance_v1';
export const BOOKING_ACTUAL_TIMES_STORAGE_KEY =
  'firstgear_booking_actual_times_v1';

export function readStoredInstructorAttendance(): CsvInstructorAttendance[] {
  try {
    const raw = localStorage.getItem(INSTRUCTOR_ATTENDANCE_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as CsvInstructorAttendance[];
  } catch {
    // Fallback
  }
  return CSV_INSTRUCTOR_ATTENDANCE;
}

export function saveStoredInstructorAttendance(
  records: CsvInstructorAttendance[]
): void {
  saveExtraList(INSTRUCTOR_ATTENDANCE_STORAGE_KEY, records);
}

export function readStoredBookingActualTimes(): CsvBookingActualTime[] {
  try {
    const raw = localStorage.getItem(BOOKING_ACTUAL_TIMES_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as CsvBookingActualTime[];
  } catch {
    // Fallback
  }
  return CSV_BOOKING_ACTUAL_TIMES;
}

export function saveStoredBookingActualTimes(
  records: CsvBookingActualTime[]
): void {
  saveExtraList(BOOKING_ACTUAL_TIMES_STORAGE_KEY, records);
}

export interface JoinedInstructorAttendance {
  record: CsvInstructorAttendance;
  instructor: CsvInstructor | null;
  instructorUser: CsvUser | null;
}

export function getJoinedInstructorAttendance(
  records: CsvInstructorAttendance[]
): JoinedInstructorAttendance[] {
  const instructors = getAllCsvInstructors();
  return records
    .map((record) => {
      const instructor =
        instructors.find((i) => i.id === record.instructor_id) ?? null;
      const instructorUser = instructor
        ? getUserById(instructor.user_id)
        : null;
      return { record, instructor, instructorUser };
    })
    .sort((a, b) =>
      b.record.attendance_date.localeCompare(a.record.attendance_date)
    );
}

export interface JoinedSessionAttendance {
  actual: CsvBookingActualTime;
  booking: CsvBooking | null;
  learnerUser: CsvUser | null;
  instructorUser: CsvUser | null;
  date: string;
}

export function getJoinedSessionAttendance(
  actuals: CsvBookingActualTime[]
): JoinedSessionAttendance[] {
  const instructors = getAllCsvInstructors();
  const learners = getAllCsvLearners();

  return actuals
    .map((actual) => {
      const booking =
        CSV_BOOKINGS.find((b) => b.id === actual.booking_id) ?? null;
      const learner = booking
        ? learners.find((l) => l.id === booking.learner_id) ?? null
        : null;
      const learnerUser = learner ? getUserById(learner.user_id) : null;
      const instructor = booking
        ? instructors.find((i) => i.id === booking.instructor_id) ?? null
        : null;
      const instructorUser = instructor
        ? getUserById(instructor.user_id)
        : null;

      return {
        actual,
        booking,
        learnerUser,
        instructorUser,
        date: formatIsoDate(actual.actual_start_at),
      };
    })
    .sort((a, b) =>
      b.actual.actual_start_at.localeCompare(a.actual.actual_start_at)
    );
}
