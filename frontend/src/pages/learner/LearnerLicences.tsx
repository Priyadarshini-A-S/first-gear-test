import { BadgeCheck } from 'lucide-react';
import ContentCard from '../../components/common/ContentCard';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import { ErrorState, LoadingState } from '../../components/common/ui';
import { useApi } from '../../hooks/useApi';
import { api } from '../../lib/api';
import { LICENCE_STATUS, formatDateTime } from '../../lib/format';
import type { Learner, LicenceStatus } from '../../types/api';

const STEPS: LicenceStatus[] = ['NOT_APPLIED', 'APPLIED', 'APPROVED'];

/** Simple licence application status (read-only for learners; the office updates it). */
export default function LearnerLicences() {
  const { data, loading, error, reload } = useApi(() => api.get<Learner>('/learners/me'), []);
  const status = data?.licenceStatus;
  const currentIndex = status === 'REJECTED' ? 1 : STEPS.indexOf(status || 'NOT_APPLIED');

  return (
    <div className="mx-auto max-w-3xl space-y-5" data-tour="page-licence-status">
      <PageHeader title="Licence Status" description="The status of your driving licence application, as recorded by the FirstGear office." />
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && status && (
        <ContentCard title="Application status" icon={BadgeCheck}>
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge label={LICENCE_STATUS[status].label} tone={LICENCE_STATUS[status].tone} dot />
              <span className="text-xs text-[#374151]">
                {data.licenceStatusUpdatedAt ? `Updated ${formatDateTime(data.licenceStatusUpdatedAt)}` : 'Not updated yet'}
              </span>
            </div>
            <p className="text-sm">{LICENCE_STATUS[status].help}</p>
            <ol className="flex items-center gap-2" aria-label="Application steps">
              {STEPS.map((step, i) => {
                const done = i <= currentIndex && status !== 'REJECTED' ? true : i < currentIndex;
                const label = i === 2 && status === 'REJECTED' ? 'Rejected' : LICENCE_STATUS[step].label;
                return (
                  <li key={step} className="flex flex-1 items-center gap-2">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                        i === 2 && status === 'REJECTED' ? 'bg-rose-100 text-rose-800' : done ? 'bg-[#A8B58A] text-[#2D3A47]' : 'bg-[#E4DCCB] text-[#374151]'
                      }`}
                      aria-current={i === currentIndex ? 'step' : undefined}
                    >
                      {i + 1}
                    </span>
                    <span className="text-xs font-medium">{label}</span>
                    {i < STEPS.length - 1 && <span className="h-px flex-1 bg-[#E4DCCB]" aria-hidden />}
                  </li>
                );
              })}
            </ol>
            <p className="text-xs text-[#374151]">Questions about your application? Contact the FirstGear office; staff update this status when anything changes.</p>
          </div>
        </ContentCard>
      )}
    </div>
  );
}
