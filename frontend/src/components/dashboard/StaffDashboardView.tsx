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
import ContentCard from '../common/ContentCard';
import PageHeader from '../common/PageHeader';
import StatCard from '../common/StatCard';
import type { StatTone } from '../common/StatCard';
import StatusBadge from '../common/StatusBadge';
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

const STAT_TONES: Record<DashboardStat['iconKey'], StatTone> = {
  learners: 'teal',
  instructors: 'navy',
  bookings: 'teal',
  payments: 'amber',
  vehicles: 'emerald',
  licences: 'navy',
};

export default function StaffDashboardView() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.name}`}
        description="Front-desk overview of active learners, bookings, payments, and learner follow-ups."
        actions={<StatusBadge label="Staff Operations" tone="slate" dot />}
      />

      {/* Summary Cards */}
      <section aria-label="Staff operational summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {STAFF_DASHBOARD_STATS.map((stat) => (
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

      {/* Upcoming Lessons + Learners Requiring Attention */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <ContentCard
          title="Upcoming Lessons"
          subtitle="Today's scheduled driving lessons"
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
          title="Learners Requiring Attention"
          subtitle="Pending payments, documents, or follow-ups"
        >
          <div className="space-y-3">
            {STAFF_ATTENTION_LEARNERS.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-slate-200/80 bg-[#FFF7E6] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[#2D3A47]">
                    {item.name}
                  </p>
                  <StatusBadge label={item.tag} tone="amber" />
                </div>
                <p className="mt-1 text-xs text-[#374151]">{item.issue}</p>
              </div>
            ))}
          </div>
        </ContentCard>
      </div>

      {/* Recent Office Activities + Notifications */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <ContentCard
          title="Recent Office Activities"
          subtitle="Front-desk updates across learners, bookings, and payments"
          className="lg:col-span-2"
        >
          <div className="space-y-2.5">
            {STAFF_OFFICE_ACTIVITIES.map((act) => (
              <div
                key={act.id}
                className="flex items-start justify-between gap-4 rounded-lg border border-slate-100 bg-[#FFF7E6] p-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#2D3A47]">
                    {act.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#374151]">
                    {act.description}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-[#374151]">
                  {act.timestamp}
                </span>
              </div>
            ))}
          </div>
        </ContentCard>

        <ContentCard
          title="Operational Notifications"
          subtitle="Reminders for today"
        >
          <div className="space-y-3">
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
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#B46A72]" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#2D3A47]">
                    {note.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#2D3A47]">
                    {note.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </ContentCard>
      </div>
    </div>
  );
}
