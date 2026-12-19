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
import ContentCard from '../common/ContentCard';
import PageHeader from '../common/PageHeader';
import StatCard from '../common/StatCard';
import type { StatTone } from '../common/StatCard';
import StatusBadge from '../common/StatusBadge';
import {
  ADMIN_ALERTS,
  ADMIN_DASHBOARD_STATS,
  ADMIN_RECENT_ACTIVITY,
  ADMIN_UPCOMING_LESSONS,
} from '../../data/mockDashboard';
import {
  readStoredBookingActualTimes,
  readStoredInstructorAttendance,
} from '../../data/csvQueries';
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

const STAT_TONES: Record<DashboardStat['iconKey'], StatTone> = {
  learners: 'teal',
  instructors: 'navy',
  bookings: 'teal',
  payments: 'amber',
  vehicles: 'emerald',
  licences: 'teal',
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
    iconColor: 'text-[#B46A72]',
    Icon: Info,
  },
};

export default function AdminDashboardView() {
  const { user } = useAuth();
  const empAttendance = readStoredInstructorAttendance();
  const sessionAttendance = readStoredBookingActualTimes();
  const presentCount = empAttendance.filter(
    (r) => r.status === 'PRESENT'
  ).length;
  const sessionAttended = sessionAttendance.filter(
    (s) => s.instructor_attended
  ).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.name}`}
        description="Daily overview of learners, instructors, fleet availability, and schedules."
        actions={<StatusBadge label="Admin Operations" tone="teal" dot />}
      />

      {/* 6 Summary Cards */}
      <section aria-label="Key metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {ADMIN_DASHBOARD_STATS.map((stat) => (
            <StatCard
              key={stat.id}
              label={stat.label}
              value={stat.value}
              detail={stat.detail}
              icon={STAT_ICONS[stat.iconKey]}
              tone={STAT_TONES[stat.iconKey]}
            />
          ))}
        </div>
      </section>

      {/* Upcoming Lessons + Important Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <ContentCard
          title="Upcoming Lessons"
          subtitle="Scheduled driving sessions for today"
          icon={Clock}
          className="lg:col-span-2"
        >
          <div className="divide-y divide-slate-100">
            {ADMIN_UPCOMING_LESSONS.map((lesson) => (
              <div
                key={lesson.id}
                className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 shrink-0 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-[#2D3A47] tabular-nums">
                    {lesson.time}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#2D3A47]">
                      {lesson.learnerName}{' '}
                      <span className="font-normal text-[#374151]">with</span>{' '}
                      {lesson.instructorName}
                    </p>
                    <p className="text-xs text-[#374151]">
                      {lesson.lessonType} · {lesson.vehicleLabel}
                    </p>
                  </div>
                </div>

                <StatusBadge
                  label={lesson.status}
                  tone={lesson.status === 'Confirmed' ? 'teal' : 'amber'}
                />
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard
          title="Important Alerts"
          subtitle="Items requiring admin attention"
        >
          <div className="space-y-3">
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
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#2D3A47]">
                      {alert.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#2D3A47]">
                      {alert.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </ContentCard>
      </div>

      {/* Recent Activity & Attendance Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <ContentCard
          title="Recent Activity"
          subtitle="Latest updates across learners, bookings, payments, and vehicles"
          className="lg:col-span-2"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {ADMIN_RECENT_ACTIVITY.map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-4 rounded-xl border border-[#E4DCCB] bg-[#FFF7E6]/60 p-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#2D3A47]">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#374151]">
                    {item.description}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-[#374151]">
                  {item.timestamp}
                </span>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard
          title="Attendance Snapshot"
          subtitle="Derived from instructor & session CSVs"
        >
          <div className="space-y-3">
            <div className="rounded-xl border border-[#E4DCCB] bg-[#FFF7E6]/60 p-3.5">
              <p className="text-xs text-[#374151]">
                Instructor Employment Records
              </p>
              <p className="mt-1 text-lg font-semibold text-[#2D3A47] tabular-nums">
                {presentCount} Present / {empAttendance.length} Total
              </p>
            </div>
            <div className="rounded-xl border border-[#E4DCCB] bg-[#FFF7E6]/60 p-3.5">
              <p className="text-xs text-[#374151]">
                Lesson Session Attendance
              </p>
              <p className="mt-1 text-lg font-semibold text-[#2D3A47] tabular-nums">
                {sessionAttended} Attended / {sessionAttendance.length} Logged
              </p>
            </div>
          </div>
        </ContentCard>
      </div>
    </div>
  );
}
