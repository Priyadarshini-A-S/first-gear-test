import ContentCard from '../../components/common/ContentCard';
import PageHeader from '../../components/common/PageHeader';
import { ErrorState, KeyValue, LoadingState } from '../../components/common/ui';
import SelfProfileSettings from '../../components/settings/SelfProfileSettings';
import { useApi } from '../../hooks/useApi';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import type { Learner } from '../../types/api';

export default function LearnerProfile() {
  const { data, loading, error, reload } = useApi(() => api.get<Learner>('/learners/me'), []);
  return (
    <div className="mx-auto max-w-5xl space-y-6" data-tour="page-profile">
      <PageHeader title="My Profile" description="Your learner record and account settings. Contact the office to change your date of birth, address or guardian." />
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <ContentCard title="Learner record">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <KeyValue label="Date of birth" value={formatDate(data.dob)} />
            <KeyValue label="Address" value={data.address} />
            <KeyValue label="Guardian" value={data.guardianName ? `${data.guardianName} (${data.guardianPhone || '—'})` : '—'} />
            <KeyValue label="Primary instructor" value={data.primaryInstructorName || 'Not assigned yet'} />
            <KeyValue label="Member since" value={formatDate(data.createdAt)} />
          </dl>
        </ContentCard>
      )}
      <SelfProfileSettings />
    </div>
  );
}
