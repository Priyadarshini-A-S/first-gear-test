import PageHeader from '../../components/common/PageHeader';
import { ErrorState, LoadingState, Notice } from '../../components/common/ui';
import InstructorAnalyticsDetail from '../../components/analytics/InstructorAnalyticsDetail';
import { useApi } from '../../hooks/useApi';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import type { InstructorAnalytics } from '../../types/api';

/** FirstGear Intelligence — the signed-in instructor's own performance only. */
export default function InstructorPerformance() {
  const { data, loading, error, reload } = useApi(() => api.get<InstructorAnalytics>('/analytics/me'), []);
  return (
    <div className="mx-auto max-w-6xl space-y-5" data-tour="page-my-performance">
      <PageHeader title="My Performance" description="Your FirstGear Intelligence score, learner feedback and trends. Comparisons use anonymous school averages." />
      {loading && !data && <LoadingState label="Calculating your performance…" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <>
          <p className="text-xs text-[#374151]">Updated {formatDateTime(data.generatedAt)}</p>
          {data.instructor.performanceScore === null && (
            <Notice tone="info">There isn't enough recorded evidence for an overall score yet. It appears automatically as you complete lessons, record assessments and receive learner ratings.</Notice>
          )}
          <InstructorAnalyticsDetail data={data} showNames={false} />
        </>
      )}
    </div>
  );
}
