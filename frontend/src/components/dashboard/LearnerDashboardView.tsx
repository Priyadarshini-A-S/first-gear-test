import { Link } from 'react-router-dom';
import { BadgeCheck, CalendarDays, TrendingUp, Wallet } from 'lucide-react';
import ContentCard from '../common/ContentCard';
import PageHeader from '../common/PageHeader';
import StatCard from '../common/StatCard';
import StatusBadge from '../common/StatusBadge';
import { ErrorState, LoadingState, ProgressBar } from '../common/ui';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import { api } from '../../lib/api';
import { LESSON_TYPE_LABEL, LICENCE_STATUS, SKILLS, formatCurrency, formatDate, formatDateTime, formatTime } from '../../lib/format';
import type { LessonItem, SkillScores } from '../../types/api';

interface LearnerDashboard {
  licenceStatus: string;
  licenceStatusUpdatedAt: string | null;
  upcomingLessons: LessonItem[];
  enrollments: Array<{ id: string; courseName: string; totalLessons: number; completedLessons: number; status: string; balance: number }>;
  outstandingBalance: number;
  latestAssessment: { skillScores: SkillScores; remarks: string | null; progressNotes: string | null; lessonDate: string } | null;
}

export default function LearnerDashboardView() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi(() => api.get<LearnerDashboard>('/dashboard'), []);
  const licence = data ? LICENCE_STATUS[data.licenceStatus] : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6" data-tour="page-dashboard">
      <PageHeader title={`Hi, ${user?.name?.split(' ')[0] || ''}`} description="Your driving course at a glance." />
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3" data-tour="dashboard-stats">
            <StatCard label="Next lesson" value={data.upcomingLessons[0] ? formatDate(data.upcomingLessons[0].startAt) : 'None booked'} detail={data.upcomingLessons[0] ? `${formatTime(data.upcomingLessons[0].startAt)} with ${data.upcomingLessons[0].instructorName}` : 'Contact the office to book'} icon={CalendarDays} tone="teal" />
            <StatCard label="Outstanding balance" value={formatCurrency(data.outstandingBalance)} detail={data.outstandingBalance > 0 ? 'Pay online from Payments' : 'All fees paid'} icon={Wallet} tone="amber" />
            <StatCard label="Licence status" value={licence?.label || '—'} detail={data.licenceStatusUpdatedAt ? `Updated ${formatDate(data.licenceStatusUpdatedAt)}` : undefined} icon={BadgeCheck} tone="emerald" />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ContentCard title="My courses" icon={TrendingUp} headerAction={<Link to="/my-courses" className="text-xs font-semibold text-[#8B464E] hover:underline">Details</Link>}>
              {data.enrollments.length === 0 ? (
                <p className="text-sm text-[#374151]">You are not enrolled in a course yet.</p>
              ) : (
                <div className="space-y-4">
                  {data.enrollments.map((e) => (
                    <div key={e.id}>
                      <p className="mb-1 text-sm font-medium">{e.courseName}</p>
                      <ProgressBar value={e.completedLessons} max={e.totalLessons} label="Lessons completed" />
                    </div>
                  ))}
                </div>
              )}
            </ContentCard>

            <ContentCard title="Upcoming lessons" icon={CalendarDays} headerAction={<Link to="/my-bookings" className="text-xs font-semibold text-[#8B464E] hover:underline">All lessons</Link>} noPadding>
              {data.upcomingLessons.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-[#374151]">No upcoming lessons.</p>
              ) : (
                <ul className="divide-y divide-[#E4DCCB]/60">
                  {data.upcomingLessons.map((l) => (
                    <li key={l.id} className="px-5 py-3 text-sm">
                      <p className="font-medium">{formatDateTime(l.startAt)}–{formatTime(l.endAt)}</p>
                      <p className="text-xs text-[#374151]">{l.instructorName} · {l.vehicleRegistration} · {LESSON_TYPE_LABEL[l.lessonType]}</p>
                    </li>
                  ))}
                </ul>
              )}
            </ContentCard>
          </div>

          <ContentCard title="Latest assessment from your instructor" icon={TrendingUp} headerAction={<Link to="/my-progress" className="text-xs font-semibold text-[#8B464E] hover:underline">Full progress</Link>}>
            {!data.latestAssessment ? (
              <p className="text-sm text-[#374151]">Your instructor's notes and skill scores will appear here after your first recorded lesson.</p>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[#374151]">Lesson on {formatDate(data.latestAssessment.lessonDate)}</p>
                <div className="flex flex-wrap gap-2">
                  {SKILLS.filter((s) => data.latestAssessment?.skillScores?.[s.key as keyof SkillScores]).map((s) => (
                    <StatusBadge key={s.key} label={`${s.label}: ${data.latestAssessment?.skillScores[s.key as keyof SkillScores]}/5`} tone="sky" />
                  ))}
                </div>
                {data.latestAssessment.remarks && <p className="text-sm">“{data.latestAssessment.remarks}”</p>}
                {data.latestAssessment.progressNotes && <p className="text-sm text-[#374151]">Progress: {data.latestAssessment.progressNotes}</p>}
              </div>
            )}
          </ContentCard>
        </>
      )}
    </div>
  );
}
