import type {
  LearnerTrainingPreferences,
  TrainingDay,
  TrainingTimePeriod,
} from '../types/admin';

const PREFS_STORAGE_KEY = 'firstgear_learner_prefs_v1';
const PRIMARY_INSTRUCTOR_KEY = 'firstgear_learner_primary_instructor_v2';

export const TRAINING_DAYS: TrainingDay[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const TRAINING_TIME_PERIODS: Array<{
  key: TrainingTimePeriod;
  label: string;
  range: string;
}> = [
  { key: 'Morning', label: 'Morning', range: '8:30 AM – 11:30 AM' },
  { key: 'Afternoon', label: 'Afternoon', range: '1:00 PM – 3:30 PM' },
  { key: 'Evening', label: 'Evening', range: '4:30 PM – 6:30 PM' },
];

export interface PrimaryInstructorAssignment {
  instructorId: string;
  instructorName: string;
  assignedAt: string;
  assignedBy: string;
}

const DEFAULT_PREFS_SEED: Record<string, LearnerTrainingPreferences> = {
  'LRN-1001': {
    preferredDays: ['Monday', 'Wednesday', 'Friday'],
    preferredTimePeriods: ['Morning'],
    lessonsPerWeek: 3,
  },
  'LRN-1002': {
    preferredDays: ['Tuesday', 'Thursday', 'Saturday'],
    preferredTimePeriods: ['Afternoon'],
    lessonsPerWeek: 2,
  },
  'LRN-1003': {
    preferredDays: ['Monday', 'Tuesday', 'Thursday'],
    preferredTimePeriods: ['Morning', 'Evening'],
    lessonsPerWeek: 3,
  },
};

const DEFAULT_ASSIGNMENTS_SEED: Record<string, PrimaryInstructorAssignment> = {};

export function loadLearnerPrefsMap(): Record<
  string,
  LearnerTrainingPreferences
> {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      return {
        ...DEFAULT_PREFS_SEED,
        ...(JSON.parse(raw) as Record<string, LearnerTrainingPreferences>),
      };
    }
  } catch {
    // Fallback
  }
  return DEFAULT_PREFS_SEED;
}

export function saveLearnerPrefs(
  learnerId: string,
  prefs: LearnerTrainingPreferences
): void {
  const map = loadLearnerPrefsMap();
  map[learnerId] = prefs;
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function loadLearnerAssignmentsMap(): Record<
  string,
  PrimaryInstructorAssignment
> {
  try {
    const raw = localStorage.getItem(PRIMARY_INSTRUCTOR_KEY);
    if (raw) {
      return {
        ...DEFAULT_ASSIGNMENTS_SEED,
        ...(JSON.parse(raw) as Record<string, PrimaryInstructorAssignment>),
      };
    }
  } catch {
    // Fallback
  }
  return DEFAULT_ASSIGNMENTS_SEED;
}

export function saveLearnerPrimaryInstructor(
  learnerId: string,
  assignment: PrimaryInstructorAssignment
): void {
  const map = loadLearnerAssignmentsMap();
  map[learnerId] = assignment;
  try {
    localStorage.setItem(PRIMARY_INSTRUCTOR_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function clearAllLearnerAssignments(): void {
  try {
    localStorage.removeItem(PRIMARY_INSTRUCTOR_KEY);
  } catch {
    // Ignore storage errors
  }
}
