// DTOs returned by the FirstGear backend (see Backend/routes/*).

export type ApiRole = 'ADMIN' | 'STAFF' | 'INSTRUCTOR' | 'LEARNER';
export type LicenceStatus = 'NOT_APPLIED' | 'APPLIED' | 'APPROVED' | 'REJECTED';
export type LessonStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED_EARLY' | 'CANCELLED_LATE' | 'NO_SHOW';
export type LessonType = 'PRACTICAL' | 'THEORY' | 'MOCK_TEST' | 'ASSESSMENT';
export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';
export type PaymentMethod = 'CASH' | 'CARD' | 'UPI';
export type VehicleType = 'CAR' | 'TWO_WHEELER';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: ApiRole;
  learnerId: string | null;
  instructorId: string | null;
}

export interface SkillScores {
  vehicle_control?: number;
  steering?: number;
  road_awareness?: number;
  parking?: number;
}

export interface Lesson {
  id: string;
  learnerId: string;
  instructorId: string;
  vehicleId: string;
  enrollmentId: string | null;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  status: LessonStatus;
  lessonType: LessonType;
  notes: string | null;
  cancellationReason: string | null;
  cancelledAt: string | null;
  completedAt: string | null;
  learnerName: string;
  learnerPhone?: string;
  instructorName: string;
  vehicleRegistration: string;
  vehicleModel: string;
  vehicleType: VehicleType;
  courseName: string | null;
  record: {
    id: string;
    topics: string;
    skillScores: SkillScores;
    remarks: string | null;
    progressNotes: string | null;
    rating: number | null;
    updatedAt: string;
  } | null;
  learnerFeedback: { rating: number; comment: string | null } | null;
}

export interface Enrollment {
  id: string;
  courseId: string;
  courseName: string;
  vehicleType: VehicleType;
  lessonDuration?: number;
  enrolledAt: string;
  totalLessons: number;
  completedLessons: number;
  scheduledLessons?: number;
  agreedPrice?: number;
  paid?: number;
  balance?: number;
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED';
  paymentStatus?: 'UNPAID' | 'PARTIAL' | 'PAID';
  learnerId?: string;
  learnerName?: string;
}

export interface Learner {
  id: string;
  userId: string;
  name: string;
  email?: string;
  phone: string;
  isActive: boolean;
  licenceStatus: LicenceStatus;
  licenceStatusUpdatedAt: string | null;
  primaryInstructorId: string | null;
  primaryInstructorName: string | null;
  courseNames: string | null;
  enrollmentStatus: string | null;
  totalLessons: number;
  completedLessons: number;
  upcomingLessons: number;
  nextLessonAt: string | null;
  createdAt: string;
  dob?: string;
  address?: string;
  guardianName?: string | null;
  guardianPhone?: string | null;
  agreedTotal?: number;
  paidTotal?: number;
  balance?: number;
  enrollments?: Enrollment[];
  temporaryPassword?: string;
}

export interface Instructor {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  gender: 'MALE' | 'FEMALE' | null;
  qualification: string;
  qualifications: string[];
  status: 'ACTIVE' | 'ON_LEAVE';
  isActive: boolean;
  experienceYears: number | null;
  joinedDate: string | null;
  weeklyWorkingHours: number | null;
  monthlySalary?: number | null;
  primaryLearners: number;
  taughtLearners: number;
  upcomingLessons: number;
  completedLessons: number;
  temporaryPassword?: string;
}

export interface Course {
  id: string;
  name: string;
  price: number;
  vehicleType: VehicleType;
  totalLessons: number;
  lessonDuration: number;
  enrollmentCount?: number;
  activeEnrollments?: number;
}

export interface Vehicle {
  id: string;
  registrationNumber: string;
  vehicleType: VehicleType;
  model: string;
  manufacturer: string | null;
  manufacturingYear: number | null;
  fuelType: string | null;
  transmission: string | null;
  purchaseDate: string | null;
  odometerReading: number | null;
  status: 'IN_SERVICE' | 'MAINTENANCE' | 'OUT_OF_SERVICE' | 'RETIRED';
  insuranceProvider: string | null;
  insuranceExpiry: string;
  notes: string | null;
  inUseNow: boolean;
  nextLessonAt: string | null;
  upcomingLessons: number;
  lastServiceDate: string | null;
  nextServiceDate: string | null;
  earliestDocumentExpiry: string | null;
}

export interface MaintenanceRecord {
  id: string;
  vehicleId: string;
  registrationNumber: string;
  vehicleModel: string;
  maintenanceType: string;
  description: string;
  cost: number;
  serviceDate: string;
  expectedCompletionDate: string | null;
  completedDate: string | null;
  serviceProvider: string | null;
  odometerReading: number | null;
  nextServiceDate: string | null;
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  remarks: string | null;
}

export interface VehicleDocument {
  id: string;
  vehicleId: string;
  registrationNumber: string;
  vehicleModel: string;
  documentType: string;
  documentNumber: string;
  issueDate: string | null;
  expiryDate: string | null;
  notes: string | null;
  validity: 'VALID' | 'EXPIRING_SOON' | 'EXPIRED' | 'NO_EXPIRY';
  daysToExpiry: number | null;
}

export interface Payment {
  id: string;
  learnerId: string;
  enrollmentId: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  paymentDate: string;
  transactionId: string;
  provider: string;
  providerPaymentId: string | null;
  receiptNumber: string | null;
  failureReason: string | null;
  refundReason: string | null;
  refundedAt: string | null;
  createdAt: string;
  completedAt: string | null;
  learnerName: string;
  courseName: string;
  hasReceipt: boolean;
  notes?: string | null;
  recordedBy?: string | null;
}

export interface Balance {
  enrollmentId: string;
  learnerId: string;
  learnerName: string;
  courseName: string;
  agreedPrice: number;
  paid: number;
  pending: number;
  balance: number;
  paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID';
  enrollmentStatus: string;
  enrolledAt: string;
  lastPaidAt: string | null;
}

export interface PaymentConfig {
  onlineProvider: 'RAZORPAY' | 'DEV_SANDBOX' | null;
  razorpayKeyId: string | null;
  devMode: boolean;
  onlinePaymentsAvailable: boolean;
  message: string | null;
}

export interface Checkout {
  provider: 'RAZORPAY' | 'DEV_SANDBOX';
  keyId: string | null;
  orderId: string;
  amountPaise: number;
  currency: string;
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
  preferredMethod: 'upi' | 'card';
  sandbox: boolean;
}

export interface ManagedUserDto {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: ApiRole;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  temporaryPassword?: string;
}

export interface LessonItem {
  id: string;
  startAt: string;
  endAt: string;
  status: LessonStatus;
  lessonType: LessonType;
  learnerName: string;
  instructorName: string | null;
  vehicleRegistration: string;
}

// ---- analytics ------------------------------------------------------------
export interface LeaderboardRow {
  instructorId: string;
  name: string;
  status: string;
  rank: number | null;
  performanceScore: number | null;
  performanceCategory: string;
  dataConfidence: 'HIGH' | 'MODERATE' | 'LOW DATA CONFIDENCE';
  confidenceNotes: string;
  scoreCoveragePct: number;
  assignedLearners: number;
  completedLessons: number;
  dueLessons: number;
  lessonCompletionPct: number | null;
  averageRating: number | null;
  feedbackCount: number;
  skillImprovementPoints: number | null;
  skillImprovementLearners: number;
  licenceSuccessPct: number | null;
  licenceDecided: number;
  licenceApproved: number;
  sessionReliabilityPct: number | null;
  onTimeStartPct: number | null;
  learnerEngagementPct: number | null;
  components: Record<string, number | null>;
  sampleCounts: Record<string, number>;
}

export interface Methodology {
  weights: Record<string, number>;
  minimumSamples: Record<string, number>;
  minimumScoreCoveragePct: number;
  bands: Array<{ minimum: number; label: string }>;
}

export interface Benchmarks {
  performanceScore: number | null;
  lessonCompletionPct: number | null;
  averageRating: number | null;
  sessionReliabilityPct: number | null;
  licenceSuccessPct: number | null;
  scoredInstructors: number;
  totalInstructors: number;
}

export interface TrendPoint {
  month: string;
  completed_lessons: number;
  average_rating: number | null;
}

export interface Recommendation {
  instructorId?: string;
  instructorName?: string;
  recommendation: string;
  evidence: string;
  dataConfidence: string;
}

export interface AnalyticsOverview {
  generatedAt: string;
  asOf: string;
  methodology: Methodology;
  school: {
    lessons: { total: number; completed: number; scheduledUpcoming: number; cancelled: number; noShow: number; completionRatePct: number | null; awaitingCompletionUpdate: number };
    feedback: { count: number; averageRating: number | null; distribution: Record<string, number> };
    licence: { notApplied: number; applied: number; approved: number; rejected: number; decided: number; approvalRatePct: number | null };
  };
  benchmarks: Benchmarks;
  leaderboard: LeaderboardRow[];
  recommendations: Recommendation[];
  trends: Record<string, TrendPoint[]>;
}

export interface InstructorAnalytics {
  generatedAt: string;
  methodology: Methodology;
  instructor: LeaderboardRow;
  trend: TrendPoint[];
  recommendations: Recommendation[];
  feedback: Array<{ rating: number; comment: string | null; submittedAt: string; learnerName?: string }>;
  schoolBenchmarks: Benchmarks;
  rankedInstructors?: number;
}
