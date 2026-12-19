export type CsvUserRole = 'ADMIN' | 'STAFF' | 'INSTRUCTOR' | 'LEARNER';

export interface CsvUser {
  id: string;
  name: string;
  email: string;
  role: CsvUserRole;
  phone: string;
}

export interface CsvInstructor {
  id: string;
  user_id: string;
  gender: string;
  qualification: string;
  status: string;
}

export interface CsvLearner {
  id: string;
  user_id: string;
  dob: string;
  address: string;
  guardian_name: string;
  guardian_phone: string;
}

export type CsvBookingStatus =
  | 'SCHEDULED'
  | 'COMPLETED'
  | 'CANCELLED_EARLY'
  | 'CANCELLED_LATE';

export interface CsvBooking {
  id: string;
  learner_id: string;
  instructor_id: string;
  vehicle_id: string;
  start_at: string;
  end_at: string;
  status: CsvBookingStatus;
}

export interface CsvSkillScores {
  vehicle_control: number;
  steering: number;
  road_awareness: number;
  parking: number;
}

export interface CsvLessonRecord {
  id: string;
  booking_id: string;
  instructor_id: string;
  topics: string;
  skill_scores: CsvSkillScores;
  remarks: string;
  rating: number;
}

export type CsvEnrollmentStatus = 'ACTIVE' | 'COMPLETED' | 'PAUSED';

export interface CsvEnrollment {
  id: string;
  learner_id: string;
  course_id: string;
  enrolled_at: string;
  total_lessons: number;
  completed_lessons: number;
  agreed_price: number;
  status: CsvEnrollmentStatus;
}

export interface CsvCourse {
  id: string;
  name: string;
  price: number;
  vehicle_type: string;
  total_lessons: number;
  lesson_duration: number;
}

export type CsvPaymentMethod = 'CARD' | 'UPI' | 'CASH';
export type CsvPaymentStatus = 'SUCCESS' | 'FAILED';

export interface CsvPayment {
  id: string;
  learner_id: string;
  enrollment_id: string;
  amount: number;
  method: CsvPaymentMethod;
  status: CsvPaymentStatus;
  payment_date: string;
}

export type CsvTestResult = 'PENDING' | 'NOT_BOOKED' | 'PASS' | 'FAIL';

export interface CsvLicence {
  id: string;
  learner_id: string;
  licence_number: string;
  issue_date: string;
  expiry_date: string;
  test_date: string;
  test_result: CsvTestResult;
}

export interface CsvVehicle {
  id: string;
  registration_number: string;
  vehicle_type: string;
  model: string;
  status: string;
  insurance_expiry: string;
}

export type CsvInstructorAttendanceStatus =
  | 'PRESENT'
  | 'HALF_DAY'
  | 'ABSENT'
  | 'LEAVE';

export interface CsvInstructorAttendance {
  id: string;
  instructor_id: string;
  attendance_date: string;
  status: CsvInstructorAttendanceStatus;
  check_in: string;
  check_out: string;
}

export interface CsvBookingActualTime {
  booking_id: string;
  actual_start_at: string;
  actual_end_at: string;
  actual_duration_minutes: number;
  instructor_attended: boolean;
}
