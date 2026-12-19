import { useMemo } from 'react';
import {
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  Users,
} from 'lucide-react';
import EmptyState from '../common/EmptyState';
import StatusBadge from '../common/StatusBadge';
import type { BadgeTone } from '../common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import {
  formatIsoDate,
  getBookingsForInstructor,
  getInstructorByUserId,
  getLearnersForInstructor,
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
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#0F172A] sm:text-2xl">
            Welcome back, {user?.name}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Qualification: {instructor.qualification} · Status:{' '}
            {instructor.status}
          </p>
        </div>
        <span className="inline-flex w-fit items-center rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-medium text-sky-700">
          Instructor Workspace
        </span>
      </div>

      {/* Summary Cards derived strictly from CSV records */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-start justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div>
            <p className="text-sm font-medium text-slate-500">
              Assigned Bookings
            </p>
            <p className="mt-2 text-2xl font-semibold text-[#0F172A]">
              {bookings.length}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-[#0D9488]">
            <CalendarDays className="h-5 w-5" />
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
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-[#0D9488]">
            <CalendarClock className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-start justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div>
            <p className="text-sm font-medium text-slate-500">
              Completed Bookings
            </p>
            <p className="mt-2 text-2xl font-semibold text-[#0F172A]">
              {completedBookings.length}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <CalendarCheck2 className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-start justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div>
            <p className="text-sm font-medium text-slate-500">
              Assigned Learners
            </p>
            <p className="mt-2 text-2xl font-semibold text-[#0F172A]">
              {learners.length}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-[#0F172A]">
            <Users className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Upcoming Schedule + Recent Lesson Records */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                Upcoming Lesson Schedule
              </h3>
              <p className="text-xs text-slate-500">
                Scheduled bookings assigned to you
              </p>
            </div>
            <CalendarClock className="h-4 w-4 text-slate-400" />
          </div>

          {upcomingBookings.length === 0 ? (
            <EmptyState
              title="No upcoming bookings"
              description="You have no scheduled sessions at the moment."
            />
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {upcomingBookings.slice(0, 6).map((item) => (
                <div
                  key={item.booking.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-medium text-[#0F172A]">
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
        </section>

        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                Recent Lesson Records
              </h3>
              <p className="text-xs text-slate-500">
                Latest logged session evaluations
              </p>
            </div>
            <ClipboardList className="h-4 w-4 text-slate-400" />
          </div>

          {lessonRecords.length === 0 ? (
            <EmptyState title="No lesson records yet" />
          ) : (
            <div className="mt-3 space-y-3">
              {lessonRecords.slice(0, 4).map((rec) => {
                const linked = bookingMap.get(rec.booking_id);
                return (
                  <div
                    key={rec.id}
                    className="rounded-lg border border-slate-100 bg-[#F8FAFC] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#0F172A]">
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
        </section>
      </div>
    </div>
  );
}
