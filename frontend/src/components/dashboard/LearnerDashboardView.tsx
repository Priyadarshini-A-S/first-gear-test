import { useMemo } from 'react';
import {
  BadgeCheck,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  CreditCard,
} from 'lucide-react';
import EmptyState from '../common/EmptyState';
import StatusBadge from '../common/StatusBadge';
import type { BadgeTone } from '../common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import {
  getBookingsForLearner,
  getEnrollmentsForLearner,
  getLearnerByUserId,
  getLessonRecordsForLearner,
  getLicencesForLearner,
  getPaymentsForLearner,
  readStoredLessonRecords,
} from '../../data/csvQueries';
import type { CsvTestResult } from '../../types/csv';

const TEST_TONE: Record<CsvTestResult, BadgeTone> = {
  PASS: 'emerald',
  PENDING: 'amber',
  NOT_BOOKED: 'slate',
  FAIL: 'rose',
};

export default function LearnerDashboardView() {
  const { user } = useAuth();
  const learner = user ? getLearnerByUserId(user.id) : null;

  const enrollments = useMemo(
    () => (learner ? getEnrollmentsForLearner(learner.id) : []),
    [learner]
  );
  const bookings = useMemo(
    () => (learner ? getBookingsForLearner(learner.id) : []),
    [learner]
  );
  const lessonRecords = useMemo(() => {
    if (!learner) return [];
    return getLessonRecordsForLearner(learner.id, readStoredLessonRecords());
  }, [learner]);
  const payments = useMemo(
    () => (learner ? getPaymentsForLearner(learner.id) : []),
    [learner]
  );
  const licences = useMemo(
    () => (learner ? getLicencesForLearner(learner.id) : []),
    [learner]
  );

  if (!learner) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6">
        <EmptyState
          title="Learner profile not found"
          description="No learner record is linked to your user account."
        />
      </div>
    );
  }

  const activeEnrollment =
    enrollments.find((e) => e.enrollment.status === 'ACTIVE') || enrollments[0];
  const upcomingBookings = bookings.filter(
    (b) => b.booking.status === 'SCHEDULED'
  );
  const totalPaid = payments
    .filter((p) => p.payment.status === 'SUCCESS')
    .reduce((sum, p) => sum + p.payment.amount, 0);
  const latestLicence = licences[0] ?? null;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#0F172A] sm:text-2xl">
            Welcome back, {user?.name}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {activeEnrollment?.course
              ? `Enrolled in ${activeEnrollment.course.name} (${activeEnrollment.enrollment.status})`
              : 'Your driving course and lesson overview.'}
          </p>
        </div>
        <span className="inline-flex w-fit items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
          Learner Portal
        </span>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-start justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div>
            <p className="text-sm font-medium text-slate-500">
              Completed Lessons
            </p>
            <p className="mt-2 text-2xl font-semibold text-[#0F172A]">
              {activeEnrollment
                ? `${activeEnrollment.enrollment.completed_lessons} / ${activeEnrollment.enrollment.total_lessons}`
                : '0 / 0'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {activeEnrollment
                ? `${activeEnrollment.remainingLessons} remaining`
                : 'No active enrollment'}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-[#0D9488]">
            <BookOpen className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-start justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div>
            <p className="text-sm font-medium text-slate-500">
              Upcoming Bookings
            </p>
            <p className="mt-2 text-2xl font-semibold text-[#0F172A]">
              {upcomingBookings.length}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {bookings.length} total bookings
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-[#0D9488]">
            <CalendarClock className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-start justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div>
            <p className="text-sm font-medium text-slate-500">
              Payments Recorded
            </p>
            <p className="mt-2 text-2xl font-semibold text-[#0F172A]">
              ₹{totalPaid.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              From {payments.length} payment record(s)
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <CreditCard className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-start justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div>
            <p className="text-sm font-medium text-slate-500">
              Licence Test Result
            </p>
            <div className="mt-2">
              {latestLicence ? (
                <StatusBadge
                  label={latestLicence.test_result}
                  tone={TEST_TONE[latestLicence.test_result]}
                />
              ) : (
                <span className="text-sm font-medium text-slate-500">
                  No record
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              {latestLicence
                ? `${latestLicence.licence_number} · Test: ${latestLicence.test_date}`
                : 'No licence linked'}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-[#0F172A]">
            <BadgeCheck className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Upcoming Bookings + Recent Lesson Records */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                Upcoming Bookings
              </h3>
              <p className="text-xs text-slate-500">Your scheduled lessons</p>
            </div>
            <CalendarClock className="h-4 w-4 text-slate-400" />
          </div>

          {upcomingBookings.length === 0 ? (
            <EmptyState
              title="No upcoming bookings"
              description="You have no scheduled bookings right now."
            />
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {upcomingBookings.map((item) => (
                <div key={item.booking.id} className="py-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-[#0F172A]">
                      {item.date} · {item.startTime} – {item.endTime}
                    </p>
                    <StatusBadge label={item.booking.status} tone="teal" />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Instructor: {item.instructorUser?.name || 'Assigned'}
                    {item.vehicle
                      ? ` · ${item.vehicle.model} (${item.vehicle.registration_number})`
                      : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                Recent Lesson Records
              </h3>
              <p className="text-xs text-slate-500">
                Latest topics and instructor remarks
              </p>
            </div>
            <CheckCircle2 className="h-4 w-4 text-slate-400" />
          </div>

          {lessonRecords.length === 0 ? (
            <EmptyState title="No lesson records yet" />
          ) : (
            <div className="mt-3 space-y-3">
              {lessonRecords.slice(0, 3).map((item) => (
                <div
                  key={item.record.id}
                  className="rounded-lg border border-slate-100 bg-[#F8FAFC] p-3"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#0F172A]">
                      {item.date} · {item.instructorUser?.name || 'Instructor'}
                    </p>
                    <span className="text-xs font-medium text-[#0D9488]">
                      Rating: {item.record.rating}/5
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-700">
                    {item.record.topics}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Remarks: {item.record.remarks || '—'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
