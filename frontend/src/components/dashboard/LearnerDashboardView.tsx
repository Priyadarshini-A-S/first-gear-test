import { useMemo } from 'react';
import {
  BadgeCheck,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  CreditCard,
} from 'lucide-react';
import ContentCard from '../common/ContentCard';
import EmptyState from '../common/EmptyState';
import PageHeader from '../common/PageHeader';
import StatCard from '../common/StatCard';
import StatusBadge from '../common/StatusBadge';
import type { BadgeTone } from '../common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import {
  formatIsoDate,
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

  const activeEnrollments = enrollments.filter(
    (e) => e.enrollment.status === 'ACTIVE'
  );
  const primaryEnrollment = activeEnrollments[0] || enrollments[0];
  const upcomingBookings = bookings.filter(
    (b) => b.booking.status === 'SCHEDULED'
  );
  const totalPaid = payments
    .filter((p) => p.payment.status === 'SUCCESS')
    .reduce((sum, p) => sum + p.payment.amount, 0);
  const latestLicence = licences[0] ?? null;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.name}`}
        description={
          primaryEnrollment?.course
            ? `Enrolled in ${primaryEnrollment.course.name} (${primaryEnrollment.enrollment.status})`
            : 'Your driving course and lesson overview.'
        }
        actions={<StatusBadge label="Learner Portal" tone="emerald" dot />}
      />

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active Enrollments"
          value={activeEnrollments.length}
          detail={`${enrollments.length} total enrollment(s)`}
          icon={BookOpen}
          tone="navy"
        />
        <StatCard
          label="Completed Lessons"
          value={
            primaryEnrollment
              ? `${primaryEnrollment.enrollment.completed_lessons} / ${primaryEnrollment.enrollment.total_lessons}`
              : '0 / 0'
          }
          detail={primaryEnrollment?.course?.name || 'No active course'}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Remaining Lessons"
          value={primaryEnrollment ? primaryEnrollment.remainingLessons : 0}
          detail="Calculated from enrollment counts"
          icon={BookOpen}
          tone="teal"
        />
        <StatCard
          label="Upcoming Bookings"
          value={upcomingBookings.length}
          detail={`${bookings.length} total booking(s)`}
          icon={CalendarClock}
          tone="teal"
        />
      </div>

      {/* Upcoming Bookings + Recent Lesson Records */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ContentCard
          title="Upcoming Bookings"
          subtitle="Your scheduled lessons"
          icon={CalendarClock}
        >
          {upcomingBookings.length === 0 ? (
            <EmptyState
              title="No upcoming bookings"
              description="You have no scheduled bookings right now."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingBookings.map((item) => (
                <div key={item.booking.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-[#2D3A47]">
                      {item.date} · {item.startTime} – {item.endTime}
                    </p>
                    <StatusBadge label={item.booking.status} tone="teal" />
                  </div>
                  <p className="mt-0.5 text-xs text-[#374151]">
                    Instructor: {item.instructorUser?.name || 'Assigned'}
                    {item.vehicle
                      ? ` · ${item.vehicle.model} (${item.vehicle.registration_number})`
                      : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </ContentCard>

        <ContentCard
          title="Recent Lesson Records"
          subtitle="Latest topics and instructor remarks"
          icon={CheckCircle2}
        >
          {lessonRecords.length === 0 ? (
            <EmptyState title="No lesson records yet" />
          ) : (
            <div className="space-y-3">
              {lessonRecords.slice(0, 3).map((item) => (
                <div
                  key={item.record.id}
                  className="rounded-lg border border-slate-100 bg-[#FFF7E6] p-3"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#2D3A47]">
                      {item.date} · {item.instructorUser?.name || 'Instructor'}
                    </p>
                    <span className="text-xs font-medium text-[#B46A72]">
                      Rating: {item.record.rating}/5
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-700">
                    {item.record.topics}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#374151]">
                    Remarks: {item.record.remarks || '—'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </ContentCard>
      </div>

      {/* Payment Overview + Licence Information */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ContentCard
          title="Payment Overview"
          subtitle="Derived from your available payment records"
          icon={CreditCard}
        >
          {payments.length === 0 ? (
            <EmptyState title="No payment records" />
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-lg bg-[#FFF7E6] p-3.5">
                <span className="text-xs font-medium text-[#374151]">
                  Total Successful Payments
                </span>
                <span className="text-lg font-semibold text-[#2D3A47] tabular-nums">
                  ₹{totalPaid.toLocaleString()}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {payments.slice(0, 3).map((item) => (
                  <div
                    key={item.payment.id}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-medium text-[#2D3A47]">
                        ₹{item.payment.amount.toLocaleString()} ·{' '}
                        {item.payment.method}
                      </p>
                      <p className="text-[#374151]">
                        {formatIsoDate(item.payment.payment_date)}
                      </p>
                    </div>
                    <StatusBadge
                      label={item.payment.status}
                      tone={
                        item.payment.status === 'SUCCESS' ? 'emerald' : 'rose'
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </ContentCard>

        <ContentCard
          title="Licence Information"
          subtitle="Latest licence record linked to your profile"
          icon={BadgeCheck}
        >
          {!latestLicence ? (
            <EmptyState title="No licence record linked" />
          ) : (
            <div className="grid grid-cols-2 gap-4 rounded-lg bg-[#FFF7E6] p-4 text-sm">
              <div>
                <p className="text-xs text-[#374151]">Licence Number</p>
                <p className="mt-0.5 font-semibold text-[#2D3A47]">
                  {latestLicence.licence_number}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#374151]">Test Result</p>
                <div className="mt-1">
                  <StatusBadge
                    label={latestLicence.test_result}
                    tone={TEST_TONE[latestLicence.test_result]}
                  />
                </div>
              </div>
              <div>
                <p className="text-xs text-[#374151]">Test Date</p>
                <p className="mt-0.5 font-medium text-[#2D3A47]">
                  {latestLicence.test_date || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#374151]">Expiry Date</p>
                <p className="mt-0.5 font-medium text-[#2D3A47]">
                  {latestLicence.expiry_date || '—'}
                </p>
              </div>
            </div>
          )}
        </ContentCard>
      </div>
    </div>
  );
}
