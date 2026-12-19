import {
  AlertTriangle,
  BadgeCheck,
  CalendarDays,
  Clock,
  CreditCard,
  Info,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  ADMIN_UPCOMING_LESSONS,
  STAFF_ATTENTION_LEARNERS,
  STAFF_DASHBOARD_STATS,
  STAFF_NOTIFICATIONS,
  STAFF_OFFICE_ACTIVITIES,
} from '../../data/mockDashboard';
import { useAuth } from '../../context/AuthContext';
import type { DashboardStat } from '../../types/dashboard';

const STAT_ICONS: Record<DashboardStat['iconKey'], LucideIcon> = {
  learners: Users,
  instructors: Users,
  bookings: CalendarDays,
  payments: CreditCard,
  vehicles: CalendarDays,
  licences: BadgeCheck,
};

export default function StaffDashboardView() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#0F172A] sm:text-2xl">
            Welcome back, {user?.name}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Front-desk overview of active learners, bookings, payments, and learner follow-ups.
          </p>
        </div>
        <span className="inline-flex w-fit items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
          Staff Operations View
        </span>
      </div>

      {/* Summary Cards */}
      <section aria-label="Staff operational summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {STAFF_DASHBOARD_STATS.map((stat) => {
            const Icon = STAT_ICONS[stat.iconKey];
            return (
              <div
                key={stat.id}
                className="flex items-start justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs"
              >
                <div>
                  <p className="text-sm font-medium text-slate-500">
                    {stat.label}
                  </p>
                  <p className="mt-2 text-2xl font-semibold tracking-tight text-[#0F172A]">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">{stat.detail}</p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-[#0D9488]">
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Upcoming Lessons + Learners Requiring Attention */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                Upcoming Lessons
              </h3>
              <p className="text-xs text-slate-500">
                Today&apos;s scheduled driving lessons
              </p>
            </div>
            <Clock className="h-4 w-4 text-slate-400" />
          </div>

          <div className="mt-3 divide-y divide-slate-100">
            {ADMIN_UPCOMING_LESSONS.map((lesson) => (
              <div
                key={lesson.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-[#0F172A]">
                    {lesson.time}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-[#0F172A]">
                      {lesson.learnerName}{' '}
                      <span className="font-normal text-slate-400">with</span>{' '}
                      {lesson.instructorName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {lesson.lessonType} · {lesson.vehicleLabel}
                    </p>
                  </div>
                </div>

                <span
                  className={`inline-flex w-fit items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                    lesson.status === 'Confirmed'
                      ? 'border-teal-200 bg-teal-50 text-[#0D9488]'
                      : 'border-amber-200 bg-amber-50 text-amber-700'
                  }`}
                >
                  {lesson.status}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Learners Requiring Attention */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="border-b border-slate-100 pb-3.5">
            <h3 className="text-base font-semibold text-[#0F172A]">
              Learners Requiring Attention
            </h3>
            <p className="text-xs text-slate-500">
              Pending payments, documents, or follow-ups
            </p>
          </div>

          <div className="mt-4 space-y-3">
            {STAFF_ATTENTION_LEARNERS.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-slate-200/80 bg-[#F8FAFC] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[#0F172A]">
                    {item.name}
                  </p>
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                    {item.tag}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{item.issue}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Office Activities + Notifications */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="border-b border-slate-100 pb-3.5">
            <h3 className="text-base font-semibold text-[#0F172A]">
              Recent Office Activities
            </h3>
            <p className="text-xs text-slate-500">
              Front-desk updates across learners, bookings, and payments
            </p>
          </div>

          <div className="mt-3 space-y-2.5">
            {STAFF_OFFICE_ACTIVITIES.map((act) => (
              <div
                key={act.id}
                className="flex items-start justify-between gap-4 rounded-lg border border-slate-100 bg-[#F8FAFC] p-3.5"
              >
                <div>
                  <p className="text-sm font-medium text-[#0F172A]">
                    {act.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {act.description}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-slate-400">
                  {act.timestamp}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="border-b border-slate-100 pb-3.5">
            <h3 className="text-base font-semibold text-[#0F172A]">
              Operational Notifications
            </h3>
            <p className="text-xs text-slate-500">Reminders for today</p>
          </div>

          <div className="mt-4 space-y-3">
            {STAFF_NOTIFICATIONS.map((note) => (
              <div
                key={note.id}
                className={`flex items-start gap-3 rounded-lg border p-3.5 ${
                  note.severity === 'warning'
                    ? 'border-amber-200/80 bg-amber-50/70'
                    : 'border-slate-200 bg-slate-50/80'
                }`}
              >
                {note.severity === 'warning' ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                ) : (
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                )}
                <div>
                  <p className="text-sm font-medium text-[#0F172A]">
                    {note.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {note.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
