// Display formatting helpers shared across pages.
import type { BadgeTone } from '../components/common/StatusBadge';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

export function formatCurrency(value: number | null | undefined): string {
  return inr.format(Number(value) || 0);
}

/** Parses API date/time strings. Local wall-clock values ("2026-12-24T09:30:00") stay local. */
export function toDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(value: string | null | undefined): string {
  const d = toDate(value);
  return d ? d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
}

export function formatTime(value: string | null | undefined): string {
  const d = toDate(value);
  return d ? d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—';
}

export function formatDateTime(value: string | null | undefined): string {
  const d = toDate(value);
  return d ? `${formatDate(value)}, ${formatTime(value)}` : '—';
}

export function formatPercent(value: number | null | undefined, digits = 0): string {
  return value === null || value === undefined || Number.isNaN(value) ? '—' : `${value.toFixed(digits)}%`;
}

export function titleCase(value: string | null | undefined): string {
  if (!value) return '—';
  return value
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/** "YYYY-MM-DDTHH:mm" for <input type="datetime-local"> from a local date + time. */
export function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function todayIso(): string {
  return toLocalInput(new Date()).slice(0, 10);
}

// ---- status labels & badge tones ----------------------------------------
export const LESSON_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  SCHEDULED: { label: 'Scheduled', tone: 'sky' },
  COMPLETED: { label: 'Completed', tone: 'emerald' },
  CANCELLED_EARLY: { label: 'Cancelled', tone: 'slate' },
  CANCELLED_LATE: { label: 'Cancelled (late)', tone: 'rose' },
  NO_SHOW: { label: 'Learner absent', tone: 'amber' },
};

export const LESSON_TYPE_LABEL: Record<string, string> = {
  PRACTICAL: 'Practical driving',
  THEORY: 'Theory',
  MOCK_TEST: 'Mock test',
  ASSESSMENT: 'Assessment',
};

export const PAYMENT_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Pending', tone: 'amber' },
  SUCCESS: { label: 'Successful', tone: 'emerald' },
  FAILED: { label: 'Failed', tone: 'rose' },
  REFUNDED: { label: 'Refunded', tone: 'slate' },
};

export const BALANCE_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  PAID: { label: 'Paid', tone: 'emerald' },
  PARTIAL: { label: 'Partially paid', tone: 'amber' },
  UNPAID: { label: 'Unpaid', tone: 'rose' },
};

export const LICENCE_STATUS: Record<string, { label: string; tone: BadgeTone; help: string }> = {
  NOT_APPLIED: { label: 'Not Applied', tone: 'slate', help: 'No licence application has been submitted yet.' },
  APPLIED: { label: 'Applied', tone: 'sky', help: 'The application has been submitted and is awaiting a decision.' },
  APPROVED: { label: 'Approved', tone: 'emerald', help: 'The licence application was approved.' },
  REJECTED: { label: 'Rejected', tone: 'rose', help: 'The application was rejected. Speak to the office about next steps.' },
};

export const VEHICLE_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  IN_SERVICE: { label: 'In service', tone: 'emerald' },
  MAINTENANCE: { label: 'Under maintenance', tone: 'amber' },
  OUT_OF_SERVICE: { label: 'Out of service', tone: 'rose' },
  RETIRED: { label: 'Retired', tone: 'slate' },
};

export const ENROLLMENT_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  ACTIVE: { label: 'Active', tone: 'emerald' },
  PAUSED: { label: 'Paused', tone: 'amber' },
  COMPLETED: { label: 'Completed', tone: 'slate' },
};

export const SKILLS: Array<{ key: string; label: string }> = [
  { key: 'vehicle_control', label: 'Vehicle control' },
  { key: 'steering', label: 'Steering' },
  { key: 'road_awareness', label: 'Road awareness' },
  { key: 'parking', label: 'Parking' },
];
