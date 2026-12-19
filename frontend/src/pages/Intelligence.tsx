import { useState } from 'react';
import { BrainCircuit, Download, Info, RefreshCw, Star, Target, Users } from 'lucide-react';
import ContentCard from '../components/common/ContentCard';
import DataTable from '../components/common/DataTable';
import type { TableColumn } from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import { Button, ErrorState, HelpTip, LoadingState, useFlash } from '../components/common/ui';
import InstructorAnalyticsDetail, { COMPONENT_LABELS, ScoreBadge, confidenceLabel, confidenceTone } from '../components/analytics/InstructorAnalyticsDetail';
import { useApi } from '../hooks/useApi';
import { api, errorMessage } from '../lib/api';
import { formatDateTime, formatPercent } from '../lib/format';
import type { AnalyticsOverview, InstructorAnalytics, LeaderboardRow } from '../types/api';

export default function Intelligence() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const { flash, error: flashError } = useFlash();
  const { data, loading, error, reload } = useApi(
    () => api.get<AnalyticsOverview>('/analytics/overview', refreshKey ? { refresh: true } : undefined),
    [refreshKey]
  );
  const detail = useApi(
    () => (selected ? api.get<InstructorAnalytics>(`/analytics/instructors/${selected}`) : Promise.resolve(null)),
    [selected]
  );

  const exportCsv = async () => {
    try {
      await api.download('/analytics/export.csv', 'firstgear-instructor-performance.csv');
    } catch (err) {
      flashError(errorMessage(err));
    }
  };

  const columns: TableColumn<LeaderboardRow>[] = [
    { key: 'rank', header: 'Rank', render: (r) => (r.rank !== null ? <span className="font-bold tabular-nums">#{r.rank}</span> : <span className="text-xs text-[#374151]">Unranked</span>) },
    { key: 'name', header: 'Instructor', render: (r) => <div><p className="font-medium">{r.name}</p><p className="text-xs text-[#374151]">{r.assignedLearners} learners · {r.completedLessons} lessons</p></div> },
    { key: 'score', header: 'Score', render: (r) => <ScoreBadge row={r} /> },
    { key: 'conf', header: 'Evidence', render: (r) => <span title={r.confidenceNotes}><StatusBadge label={confidenceLabel(r.dataConfidence)} tone={confidenceTone(r.dataConfidence)} /></span> },
    { key: 'completion', header: 'Completion', render: (r) => <span className="tabular-nums">{formatPercent(r.lessonCompletionPct)}</span> },
    { key: 'rating', header: 'Rating', render: (r) => <span className="tabular-nums">{r.averageRating !== null ? `${r.averageRating.toFixed(2)} (${r.feedbackCount})` : '—'}</span> },
    { key: 'skill', header: 'Skill change', render: (r) => <span className="tabular-nums">{r.skillImprovementPoints !== null ? `${r.skillImprovementPoints >= 0 ? '+' : ''}${r.skillImprovementPoints.toFixed(2)}` : '—'}</span> },
    { key: 'licence', header: 'Licence approval', render: (r) => <span className="tabular-nums">{r.licenceDecided ? `${formatPercent(r.licenceSuccessPct)} (${r.licenceApproved}/${r.licenceDecided})` : '—'}</span> },
    { key: 'rel', header: 'Reliability', render: (r) => <span className="tabular-nums">{formatPercent(r.sessionReliabilityPct)}</span> },
    { key: 'open', header: '', render: (r) => <Button size="sm" variant="secondary" onClick={() => setSelected(r.instructorId)}>Details</Button> },
  ];

  const scored = (data?.leaderboard || []).filter((r) => r.performanceScore !== null);

  return (
    <div className="mx-auto max-w-7xl space-y-6" data-tour="page-intelligence">
      <PageHeader
        title="FirstGear Intelligence"
        description="Instructor performance analytics computed from live lessons, learner feedback, skill assessments and licence outcomes."
        actions={
          <>
            <Button variant="secondary" icon={<RefreshCw className="h-4 w-4" />} loading={loading && Boolean(data)} onClick={() => setRefreshKey((k) => k + 1)}>Refresh</Button>
            <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={exportCsv} data-tour="action-export-analytics">Export CSV</Button>
          </>
        }
      />
      {flash}
      {loading && !data && <LoadingState label="Running the scoring engine on current data…" />}
      {error && <ErrorState message={error} onRetry={reload} />}

      {data && (
        <>
          <p className="text-xs text-[#374151]">Computed {formatDateTime(data.generatedAt)} · data as of {formatDateTime(data.asOf)}</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" data-tour="intelligence-kpis">
            <StatCard label="Lesson completion" value={formatPercent(data.school.lessons.completionRatePct, 1)} detail={`${data.school.lessons.completed} completed · ${data.school.lessons.awaitingCompletionUpdate} awaiting update`} icon={Target} tone="emerald" />
            <StatCard label="Learner rating" value={data.school.feedback.averageRating !== null ? `${data.school.feedback.averageRating.toFixed(2)} / 5` : '—'} detail={`${data.school.feedback.count} ratings`} icon={Star} tone="amber" />
            <StatCard label="Licence approval rate" value={formatPercent(data.school.licence.approvalRatePct, 1)} detail={`${data.school.licence.approved} approved · ${data.school.licence.rejected} rejected · ${data.school.licence.applied} pending`} icon={BrainCircuit} tone="teal" />
            <StatCard label="Instructors scored" value={`${data.benchmarks.scoredInstructors}/${data.benchmarks.totalInstructors}`} detail={data.benchmarks.performanceScore !== null ? `Average score ${data.benchmarks.performanceScore.toFixed(1)}` : 'Not enough evidence yet'} icon={Users} tone="navy" />
          </div>

          <div className="space-y-2" data-tour="intelligence-leaderboard">
            <h3 className="flex items-center gap-1.5 text-base font-semibold">
              Performance leaderboard
              <HelpTip text="Only instructors with enough evidence (a score backed by at least half of the scoring weight, and not 'Insufficient data') are ranked. Others are listed as Unranked rather than placed at the bottom." />
            </h3>
            <DataTable columns={columns} data={data.leaderboard} keyExtractor={(r) => r.instructorId} emptyTitle="No instructors" />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ContentCard title="Score comparison" subtitle="Scored instructors only; line = school average">
              {scored.length === 0 ? (
                <p className="text-sm text-[#374151]">No instructor has enough evidence for a score yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {scored.map((r) => (
                    <li key={r.instructorId}>
                      <div className="flex justify-between text-xs"><span>{r.name}</span><span className="tabular-nums">{r.performanceScore?.toFixed(1)}</span></div>
                      <div className="relative mt-1 h-2.5 rounded-full bg-[#E4DCCB]">
                        <div className="h-2.5 rounded-full bg-[#B46A72]" style={{ width: `${r.performanceScore}%` }} />
                        {data.benchmarks.performanceScore !== null && <div className="absolute top-[-3px] h-4 w-0.5 bg-[#2D3A47]" style={{ left: `${data.benchmarks.performanceScore}%` }} />}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </ContentCard>
            <ContentCard title="Insights & recommendations" subtitle="Evidence-based prompts for review, not automatic decisions">
              {data.recommendations.length === 0 ? (
                <p className="text-sm text-[#374151]">No recommendations right now.</p>
              ) : (
                <ul className="max-h-80 space-y-2.5 overflow-y-auto">
                  {data.recommendations.map((r, i) => (
                    <li key={i} className="rounded-xl bg-[#FFF7E6] p-3 text-sm">
                      <p className="font-medium">{r.instructorName}: {r.recommendation}</p>
                      <p className="mt-0.5 text-xs text-[#374151]">{r.evidence}</p>
                    </li>
                  ))}
                </ul>
              )}
            </ContentCard>
          </div>

          <ContentCard title="How scores are calculated" icon={Info}>
            <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
              <ul className="space-y-1.5">
                {Object.entries(data.methodology.weights).map(([k, w]) => (
                  <li key={k} className="flex justify-between gap-3">
                    <span>{COMPONENT_LABELS[k]?.label || k}</span>
                    <span className="tabular-nums text-[#374151]">{(w * 100).toFixed(0)}% · min n={data.methodology.minimumSamples[k]}</span>
                  </li>
                ))}
              </ul>
              <ul className="list-disc space-y-1.5 pl-5 text-xs text-[#374151]">
                <li>A component is only scored when it meets its minimum sample; otherwise it is shown as “Not scored”, never estimated.</li>
                <li>The overall score is withheld when less than {data.methodology.minimumScoreCoveragePct}% of the weight has evidence.</li>
                <li>Learner no-shows, cancellations and future lessons do not count against completion.</li>
                <li>Licence outcomes come from each learner’s licence status and are attributed to the instructor who taught most of their lessons. Attempt numbers are not recorded, so this is an approval rate.</li>
                <li>Staff daily attendance is no longer collected and is not part of any score.</li>
              </ul>
            </div>
          </ContentCard>
        </>
      )}

      <Modal isOpen={Boolean(selected)} title={detail.data?.instructor.name || 'Instructor'} subtitle="Performance detail" onClose={() => setSelected(null)} maxWidthClass="max-w-5xl">
        {detail.loading && !detail.data && <LoadingState />}
        {detail.error && <ErrorState message={detail.error} onRetry={detail.reload} />}
        {detail.data && <InstructorAnalyticsDetail data={detail.data} showNames />}
      </Modal>
    </div>
  );
}
