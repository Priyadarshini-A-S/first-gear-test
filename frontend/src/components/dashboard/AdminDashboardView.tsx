import {
  AlertTriangle,
  BadgeCheck,
  CalendarDays,
  Car,
  Clock,
  CreditCard,
  Info,
  UserCheck,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  ADMIN_ALERTS,
  ADMIN_DASHBOARD_STATS,
  ADMIN_RECENT_ACTIVITY,
  ADMIN_UPCOMING_LESSONS,
} from '../../data/mockDashboard';
import { useAuth } from '../../context/AuthContext';
import type { AlertItem, DashboardStat } from '../../types/dashboard';

const STAT_ICONS: Record<DashboardStat['iconKey'], LucideIcon> = {
  learners: Users,
  instructors: UserCheck,
  bookings: CalendarDays,
  payments: CreditCard,
  vehicles: Car,
  licences: BadgeCheck,
};

const ALERT_STYLES: Record<
  AlertItem['severity'],
  { container: string; iconColor: string; Icon: LucideIcon }
> = {
  urgent: {
    container: 'border-rose-200/80 bg-rose-50/70',
    iconColor: 'text-rose-600',
    Icon: AlertTriangle,
  },
  warning: {
    container: 'border-amber-200/80 bg-amber-50/70',
    iconColor: 'text-amber-600',
    Icon: AlertTriangle,
  },
  info: {
    container: 'border-slate-200 bg-slate-50/80',
    iconColor: 'text-[#0D9488]',
    Icon: Info,
  },
};

export default function AdminDashboardView() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#0F172A] sm:text-2xl">
            Welcome back, {user?.name}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Daily overview of learners, instructors, fleet availability, and schedules.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-[#0D9488]">
          Mock Operational Data
        </span>
      </div>

      {/* 6 Summary Cards */}
      <section aria-label="Key metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {ADMIN_DASHBOARD_STATS.map((stat) => {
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

      {/* Upcoming Lessons + Important Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Upcoming Lessons */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                Upcoming Lessons
              </h3>
              <p className="text-xs text-slate-500">
                Scheduled driving sessions for today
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

        {/* Important Alerts */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="border-b border-slate-100 pb-3.5">
            <h3 className="text-base font-semibold text-[#0F172A]">
              Important Alerts
            </h3>
            <p className="text-xs text-slate-500">
              Items requiring admin attention
            </p>
          </div>

          <div className="mt-4 space-y-3">
            {ADMIN_ALERTS.map((alert) => {
              const style = ALERT_STYLES[alert.severity];
              const AlertIcon = style.Icon;
              return (
                <div
                  key={alert.id}
                  className={`flex items-start gap-3 rounded-lg border p-3.5 ${style.container}`}
                >
                  <AlertIcon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`}
                  />
                  <div>
                    <p className="text-sm font-medium text-[#0F172A]">
                      {alert.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {alert.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Recent Activity */}
      <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="border-b border-slate-100 pb-3.5">
          <h3 className="text-base font-semibold text-[#0F172A]">
            Recent Activity
          </h3>
          <p className="text-xs text-slate-500">
            Latest updates across learners, bookings, payments, and vehicles
          </p>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {ADMIN_RECENT_ACTIVITY.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-4 rounded-lg border border-slate-100 bg-[#F8FAFC] p-3.5"
            >
              <div>
                <p className="text-sm font-medium text-[#0F172A]">
                  {item.title}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {item.description}
                </p>
              </div>
              <span className="shrink-0 text-[11px] text-slate-400">
                {item.timestamp}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
