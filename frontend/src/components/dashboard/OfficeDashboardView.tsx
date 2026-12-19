import { Link } from 'react-router-dom';
import { AlertTriangle, BadgeCheck, BrainCircuit, CalendarDays, Car, CreditCard, Info, UserCheck, Users, Wallet } from 'lucide-react';
import ContentCard from '../common/ContentCard';
import PageHeader from '../common/PageHeader';
import StatCard from '../common/StatCard';
import StatusBadge from '../common/StatusBadge';
import { ErrorState, HelpTip, LoadingState } from '../common/ui';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import { api } from '../../lib/api';
import { LESSON_TYPE_LABEL, PAYMENT_STATUS, formatCurrency, formatDateTime, formatTime } from '../../lib/format';
import type { LessonItem } from '../../types/api';

interface OfficeDashboard {
  counts: {
    activeLearners: number;
    activeEnrollments: number;
    activeInstructors: number;
    vehiclesInService: number;
    vehiclesTotal: number;
    licenceApplied: number;
    licenceApproved: number;
    unassignedLearners: number;
  };
  lessonsToday: { scheduled: number; completed: number; cancelled: number; no_show: number };
  upcomingLessons: LessonItem[];
  finance: { collectedThisMonth: number; outstanding: number };
  alerts: Array<{ kind: string; message: string; severity: 'critical' | 'warning' | 'info' }>;
  recentPayments: Array<{ id: string; amount: number; method: string; status: string; paymentDate: string; learnerName: string }>;
}

const ALERT_STYLE = {
  critical: 'border-rose-200/80 bg-rose-50/70 text-rose-900',
  warning: 'border-amber-200/80 bg-amber-50/70 text-amber-900',
  info: 'border-slate-200 bg-slate-50/80 text-[#2D3A47]',
};

export default function OfficeDashboardView() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { data, loading, error, reload } = useApi(() => api.get<OfficeDashboard>('/dashboard'), []);

  return (
    <div className="mx-auto max-w-7xl space-y-6" data-tour="page-dashboard">
      <PageHeader
        title={`Welcome back, ${user?.name?.split(' ')[0] || ''}`}
        description={isAdmin ? 'School-wide overview from live data.' : 'Front-desk overview for today.'}
        actions={
          <>
            <Link to="/register" data-tour="action-register-learner" className="rounded-lg bg-[#B46A72] px-4 py-2 text-sm font-medium text-white hover:bg-[#9C565E]">
              Register learner
            </Link>
            <Link to="/bookings" data-tour="action-schedule-lesson" className="rounded-lg border border-[#E4DCCB] bg-white px-4 py-2 text-sm font-medium text-[#2D3A47] hover:bg-[#FFF7E6]">
              Schedule lesson
            </Link>
          </>
        }
      />

      {loading && !data && <LoadingState label="Loading dashboard…" />}
      {error && <ErrorState message={error} onRetry={reload} />}

      {data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" data-tour="dashboard-stats">
            <StatCard label="Active learners" value={data.counts.activeLearners} detail={`${data.counts.activeEnrollments} active enrollments`} icon={Users} tone="teal" />
            <StatCard label="Lessons today" value={data.lessonsToday.scheduled + data.lessonsToday.completed} detail={`${data.lessonsToday.completed} completed · ${data.lessonsToday.cancelled} cancelled`} icon={CalendarDays} tone="navy" />
            <StatCard label="Collected this month" value={formatCurrency(data.finance.collectedThisMonth)} detail={`${formatCurrency(data.finance.outstanding)} outstanding`} icon={Wallet} tone="amber" />
            <StatCard label="Vehicles in service" value={`${data.counts.vehiclesInService}/${data.counts.vehiclesTotal}`} detail={`${data.counts.activeInstructors} active instructors`} icon={Car} tone="emerald" />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <ContentCard
              title="Upcoming lessons"
              subtitle="Next scheduled lessons across the school"
              className="lg:col-span-2"
              headerAction={<Link to="/bookings" className="text-xs font-semibold text-[#8B464E] hover:underline">View all</Link>}
              noPadding
            >
              {data.upcomingLessons.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-[#374151]">No upcoming lessons are scheduled.</p>
              ) : (
                <ul className="divide-y divide-[#E4DCCB]/60">
                  {data.upcomingLessons.map((l) => (
                    <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-[#2D3A47]">{l.learnerName}</p>
                        <p className="text-xs text-[#374151]">
                          {l.instructorName} · {l.vehicleRegistration} · {LESSON_TYPE_LABEL[l.lessonType]}
                        </p>
                      </div>
                      <span className="text-xs font-medium tabular-nums text-[#2D3A47]">
                        {formatDateTime(l.startAt)}–{formatTime(l.endAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </ContentCard>

            <div className="space-y-6">
              <ContentCard title="Alerts" subtitle="Documents, maintenance and pending payments" icon={AlertTriangle}>
                {data.alerts.length === 0 ? (
                  <p className="text-sm text-[#374151]">Nothing needs attention right now.</p>
                ) : (
                  <ul className="space-y-2">
                    {data.alerts.map((a, i) => (
                      <li key={i} className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${ALERT_STYLE[a.severity]}`}>
                        {a.severity === 'info' ? <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                        <span>{a.message}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </ContentCard>

              <ContentCard title="Learners & licences" icon={BadgeCheck}>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="flex items-center gap-1 text-xs text-[#374151]">
                      Licence applied <HelpTip text="Learners whose licence application is submitted and awaiting a decision." />
                    </dt>
                    <dd className="text-lg font-semibold tabular-nums">{data.counts.licenceApplied}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#374151]">Licence approved</dt>
                    <dd className="text-lg font-semibold tabular-nums">{data.counts.licenceApproved}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-[#374151]">Learners without a primary instructor</dt>
                    <dd className="flex items-center justify-between">
                      <span className="text-lg font-semibold tabular-nums">{data.counts.unassignedLearners}</span>
                      {data.counts.unassignedLearners > 0 && (
                        <Link to="/learner-assignment" className="text-xs font-semibold text-[#8B464E] hover:underline">
                          Assign
                        </Link>
                      )}
                    </dd>
                  </div>
                </dl>
              </ContentCard>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <ContentCard
              title="Recent payments"
              icon={CreditCard}
              className="lg:col-span-2"
              headerAction={<Link to="/payments" className="text-xs font-semibold text-[#8B464E] hover:underline">Open payments</Link>}
              noPadding
            >
              {data.recentPayments.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-[#374151]">No payments recorded yet.</p>
              ) : (
                <ul className="divide-y divide-[#E4DCCB]/60">
                  {data.recentPayments.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                      <div>
                        <p className="font-medium">{p.learnerName}</p>
                        <p className="text-xs text-[#374151]">
                          {formatDateTime(p.paymentDate)} · {p.method}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold tabular-nums">{formatCurrency(p.amount)}</span>
                        <StatusBadge label={PAYMENT_STATUS[p.status]?.label || p.status} tone={PAYMENT_STATUS[p.status]?.tone} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </ContentCard>
            {isAdmin ? (
              <ContentCard title="FirstGear Intelligence" icon={BrainCircuit}>
                <p className="text-sm text-[#374151]">
                  Instructor performance from live lesson completion, learner feedback, skill progress and licence outcomes.
                </p>
                <Link to="/intelligence" className="mt-4 inline-flex rounded-lg bg-[#2D3A47] px-4 py-2 text-sm font-medium text-white hover:bg-slate-800">
                  Open analytics
                </Link>
              </ContentCard>
            ) : (
              <ContentCard title="Quick links" icon={UserCheck}>
                <ul className="space-y-2 text-sm">
                  <li><Link className="text-[#8B464E] hover:underline" to="/learners">Find a learner</Link></li>
                  <li><Link className="text-[#8B464E] hover:underline" to="/payments">Record a desk payment</Link></li>
                  <li><Link className="text-[#8B464E] hover:underline" to="/learner-assignment">Assign instructors</Link></li>
                </ul>
              </ContentCard>
            )}
          </div>
        </>
      )}
    </div>
  );
}
