import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarDays, CheckCircle2, Star, Users } from 'lucide-react';
import ContentCard from '../common/ContentCard';
import PageHeader from '../common/PageHeader';
import StatCard from '../common/StatCard';
import StatusBadge from '../common/StatusBadge';
import { ErrorState, LoadingState } from '../common/ui';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import { api } from '../../lib/api';
import { LESSON_STATUS, LESSON_TYPE_LABEL, formatDateTime, formatTime } from '../../lib/format';
import type { LessonItem } from '../../types/api';

interface InstructorDashboard {
  counts: { lessonsToday: number; upcomingLessons: number; completedLessons: number; learners: number; averageRating: number | null; feedbackCount: number };
  upcomingLessons: LessonItem[];
  needsAttention: LessonItem[];
}

export default function InstructorDashboardView() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.get<InstructorDashboard>('/dashboard'), []);

  return (
    <div className="mx-auto max-w-7xl space-y-6" data-tour="page-dashboard">
      <PageHeader title={`Hello, ${user?.name?.split(' ')[0] || ''}`} description="Your lessons and learners at a glance." />
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" data-tour="dashboard-stats">
            <StatCard label="Lessons today" value={data.counts.lessonsToday} icon={CalendarDays} tone="teal" />
            <StatCard label="Upcoming lessons" value={data.counts.upcomingLessons} icon={CalendarDays} tone="navy" />
            <StatCard label="Completed lessons" value={data.counts.completedLessons} icon={CheckCircle2} tone="emerald" />
            <StatCard
              label="Learner rating"
              value={data.counts.averageRating !== null ? `${Number(data.counts.averageRating).toFixed(2)} / 5` : '—'}
              detail={`${data.counts.feedbackCount} ratings · ${data.counts.learners} learners`}
              icon={Star}
              tone="amber"
            />
          </div>

          {data.needsAttention.length > 0 && (
            <ContentCard title="Needs your update" subtitle="Lessons that have started but are not marked, or completed lessons without notes" icon={AlertTriangle} noPadding>
              <ul className="divide-y divide-[#E4DCCB]/60">
                {data.needsAttention.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div>
                      <p className="font-medium">{l.learnerName}</p>
                      <p className="text-xs text-[#374151]">{formatDateTime(l.startAt)} · {l.vehicleRegistration}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge label={l.status === 'SCHEDULED' ? 'Awaiting completion' : 'Notes missing'} tone="amber" />
                      <Link to={l.status === 'SCHEDULED' ? '/my-bookings' : '/lesson-records'} className="text-xs font-semibold text-[#8B464E] hover:underline">
                        Update
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </ContentCard>
          )}

          <ContentCard title="Upcoming lessons" icon={Users} headerAction={<Link to="/my-bookings" className="text-xs font-semibold text-[#8B464E] hover:underline">All lessons</Link>} noPadding>
            {data.upcomingLessons.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-[#374151]">No upcoming lessons.</p>
            ) : (
              <ul className="divide-y divide-[#E4DCCB]/60">
                {data.upcomingLessons.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div>
                      <p className="font-medium">{l.learnerName}</p>
                      <p className="text-xs text-[#374151]">{LESSON_TYPE_LABEL[l.lessonType]} · {l.vehicleRegistration}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs tabular-nums">{formatDateTime(l.startAt)}–{formatTime(l.endAt)}</span>
                      <StatusBadge label={LESSON_STATUS[l.status].label} tone={LESSON_STATUS[l.status].tone} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </ContentCard>
        </>
      )}
    </div>
  );
}
