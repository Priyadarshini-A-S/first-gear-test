import { useMemo } from 'react';
import {
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  Users,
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
  getBookingsForInstructor,
  getInstructorByUserId,
  getLearnersForInstructor,
  readStoredInstructorAttendance,
  readStoredLessonRecords,
} from '../../data/csvQueries';
import type { CsvBookingStatus } from '../../types/csv';

const BOOKING_TONES: Record<CsvBookingStatus, BadgeTone> = {
  SCHEDULED: 'teal',
  COMPLETED: 'emerald',
  CANCELLED_EARLY: 'amber',
  CANCELLED_LATE: 'rose',
};

export default function InstructorDashboardView() {
  const { user } = useAuth();
  const instructor = user ? getInstructorByUserId(user.id) : null;

  const bookings = useMemo(
    () => (instructor ? getBookingsForInstructor(instructor.id) : []),
    [instructor]
  );
  const learners = useMemo(
    () => (instructor ? getLearnersForInstructor(instructor.id) : []),
    [instructor]
  );
  const lessonRecords = useMemo(() => {
    if (!instructor) return [];
    return readStoredLessonRecords().filter(
      (r) => r.instructor_id === instructor.id
    );
  }, [instructor]);

  const upcomingBookings = bookings.filter(
    (b) => b.booking.status === 'SCHEDULED'
  );
  const completedBookings = bookings.filter(
    (b) => b.booking.status === 'COMPLETED'
  );

  const myPresentDays = useMemo(() => {
    if (!instructor) return 0;
    return readStoredInstructorAttendance().filter(
      (r) => r.instructor_id === instructor.id && r.status === 'PRESENT'
    ).length;
  }, [instructor]);

  const bookingMap = useMemo(
    () => new Map(bookings.map((b) => [b.booking.id, b])),
    [bookings]
  );

  if (!instructor) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6">
        <EmptyState
          title="Instructor profile not found"
          description="No instructor record is linked to your user account."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.name}`}
        description={`Qualification: ${instructor.qualification} · Status: ${instructor.status} · Present days recorded: ${myPresentDays}`}
        actions={<StatusBadge label="Instructor Workspace" tone="sky" dot />}
      />

      {/* Summary Cards derived strictly from CSV records */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Assigned Bookings"
          value={bookings.length}
          icon={CalendarDays}
          tone="teal"
        />
        <StatCard
          label="Upcoming Bookings"
          value={upcomingBookings.length}
          icon={CalendarClock}
          tone="teal"
        />
        <StatCard
          label="Completed Bookings"
          value={completedBookings.length}
          icon={CalendarCheck2}
          tone="emerald"
        />
        <StatCard
          label="Assigned Learners"
          value={learners.length}
          icon={Users}
          tone="navy"
        />
      </div>

      {/* Upcoming Schedule + Recent Lesson Records */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <ContentCard
          title="Upcoming Lesson Schedule"
          subtitle="Scheduled bookings assigned to you"
          icon={CalendarClock}
          className="lg:col-span-2"
        >
          {upcomingBookings.length === 0 ? (
            <EmptyState
              title="No upcoming bookings"
              description="You have no scheduled sessions at the moment."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingBookings.slice(0, 6).map((item) => (
                <div
                  key={item.booking.id}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#111827]">
                      {item.learnerUser?.name || 'Unknown Learner'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.date} · {item.startTime} – {item.endTime}
                      {item.vehicle
                        ? ` · ${item.vehicle.model} (${item.vehicle.registration_number})`
                        : ''}
                    </p>
                  </div>
                  <StatusBadge
                    label={item.booking.status}
                    tone={BOOKING_TONES[item.booking.status]}
                  />
                </div>
              ))}
            </div>
          )}
        </ContentCard>

        <ContentCard
          title="Recent Lesson Records"
          subtitle="Latest logged session evaluations"
          icon={ClipboardList}
        >
          {lessonRecords.length === 0 ? (
            <EmptyState title="No lesson records yet" />
          ) : (
            <div className="space-y-3">
              {lessonRecords.slice(0, 4).map((rec) => {
                const linked = bookingMap.get(rec.booking_id);
                return (
                  <div
                    key={rec.id}
                    className="rounded-lg border border-slate-100 bg-[#F4F2EF] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#111827]">
                        {linked?.learnerUser?.name || 'Learner'}
                      </p>
                      <span className="text-[11px] text-slate-400">
                        {linked ? formatIsoDate(linked.booking.start_at) : '—'}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-1 text-xs text-slate-600">
                      {rec.topics}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Remarks: {rec.remarks || '—'} · Rating: {rec.rating}/5
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </ContentCard>
      </div>
    </div>
  );
}
