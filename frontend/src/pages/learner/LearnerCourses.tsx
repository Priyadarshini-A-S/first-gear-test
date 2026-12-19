import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import ContentCard from '../../components/common/ContentCard';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import { ErrorState, KeyValue, LoadingState, ProgressBar } from '../../components/common/ui';
import { useApi } from '../../hooks/useApi';
import { api } from '../../lib/api';
import { BALANCE_STATUS, ENROLLMENT_STATUS, formatCurrency, formatDate, titleCase } from '../../lib/format';
import type { Learner } from '../../types/api';

export default function LearnerCourses() {
  const { data, loading, error, reload } = useApi(() => api.get<Learner>('/learners/me'), []);
  return (
    <div className="mx-auto max-w-5xl space-y-5" data-tour="page-my-courses">
      <PageHeader title="My Courses" description="Your enrollments, lesson progress and fees." />
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && !data.enrollments?.length && (
        <ContentCard>
          <p className="py-6 text-center text-sm text-[#374151]">You are not enrolled in a course yet. Please contact the FirstGear office.</p>
        </ContentCard>
      )}
      {data?.enrollments?.map((e) => (
        <ContentCard key={e.id} title={e.courseName} icon={BookOpen} headerAction={<StatusBadge label={ENROLLMENT_STATUS[e.status].label} tone={ENROLLMENT_STATUS[e.status].tone} />}>
          <div className="space-y-4">
            <ProgressBar value={e.completedLessons} max={e.totalLessons} label="Lessons completed" />
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <KeyValue label="Vehicle" value={titleCase(e.vehicleType)} />
              <KeyValue label="Lesson length" value={e.lessonDuration ? `${e.lessonDuration} min` : '—'} />
              <KeyValue label="Enrolled" value={formatDate(e.enrolledAt)} />
              <KeyValue label="Scheduled" value={`${e.scheduledLessons ?? 0} upcoming`} />
              <KeyValue label="Course fee" value={formatCurrency(e.agreedPrice)} />
              <KeyValue label="Paid" value={formatCurrency(e.paid)} />
              <KeyValue label="Balance" value={<strong>{formatCurrency(e.balance)}</strong>} />
              <KeyValue label="Payment status" value={e.paymentStatus ? <StatusBadge label={BALANCE_STATUS[e.paymentStatus].label} tone={BALANCE_STATUS[e.paymentStatus].tone} /> : '—'} />
            </dl>
            {Boolean(e.balance) && (
              <Link to="/payments" className="inline-flex rounded-lg bg-[#B46A72] px-4 py-2 text-sm font-medium text-white hover:bg-[#9C565E]">Pay balance</Link>
            )}
          </div>
        </ContentCard>
      ))}
    </div>
  );
}
