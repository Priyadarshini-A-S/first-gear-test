import ContentCard from '../../components/common/ContentCard';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import { ErrorState, KeyValue, LoadingState } from '../../components/common/ui';
import SelfProfileSettings from '../../components/settings/SelfProfileSettings';
import { useApi } from '../../hooks/useApi';
import { api } from '../../lib/api';
import { formatCurrency, formatDate } from '../../lib/format';
import type { Instructor } from '../../types/api';

export default function InstructorProfile() {
  const { data, loading, error, reload } = useApi(() => api.get<Instructor>('/instructors/me'), []);
  return (
    <div className="mx-auto max-w-5xl space-y-6" data-tour="page-profile">
      <PageHeader title="My Profile" description="Your instructor record and account settings." />
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <ContentCard title={data.name} subtitle={data.email} headerAction={<StatusBadge label={data.status === 'ACTIVE' ? 'Active' : 'On leave'} tone={data.status === 'ACTIVE' ? 'emerald' : 'amber'} dot />}>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <KeyValue label="Qualifications" value={data.qualifications.join(', ')} />
            <KeyValue label="Experience" value={data.experienceYears !== null ? `${data.experienceYears} years` : '—'} />
            <KeyValue label="Joined" value={formatDate(data.joinedDate)} />
            <KeyValue label="Weekly hours" value={data.weeklyWorkingHours ?? '—'} />
            <KeyValue label="Primary learners" value={data.primaryLearners} />
            <KeyValue label="Upcoming lessons" value={data.upcomingLessons} />
            <KeyValue label="Completed lessons" value={data.completedLessons} />
            {data.monthlySalary !== undefined && <KeyValue label="Monthly salary" value={data.monthlySalary !== null ? formatCurrency(data.monthlySalary) : '—'} />}
          </dl>
        </ContentCard>
      )}
      <SelfProfileSettings />
    </div>
  );
}
