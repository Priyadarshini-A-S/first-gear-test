import { Lightbulb, MessageSquareText, TrendingUp } from 'lucide-react';
import ContentCard from '../common/ContentCard';
import StatusBadge from '../common/StatusBadge';
import type { BadgeTone } from '../common/StatusBadge';
import { HelpTip } from '../common/ui';
import { formatDate, formatPercent } from '../../lib/format';
import type { Benchmarks, InstructorAnalytics, LeaderboardRow, Methodology } from '../../types/api';

export const COMPONENT_LABELS: Record<string, { label: string; help: string }> = {
  licence_success: { label: 'Licence success', help: 'Share of decided licence applications (Approved vs Rejected) among learners whose lessons were mostly with this instructor.' },
  learner_feedback: { label: 'Learner feedback', help: 'Average learner rating (1–5) scaled to 0–100.' },
  skill_improvement: { label: 'Skill improvement', help: 'Average change in skill scores between a learner’s first and latest assessed lessons. No change = 50, +4 points = 100.' },
  lesson_completion: { label: 'Lesson completion', help: 'Completed lessons ÷ lessons that were due. Learner no-shows, cancellations and future lessons are excluded.' },
  learner_engagement: { label: 'Learner engagement', help: 'Combines active allocation, course progression and how many completed lessons have records.' },
  session_reliability: { label: 'Session reliability', help: 'Lesson-level attendance and on-time starts from recorded actual times. (Staff daily attendance is not used.)' },
};

export function confidenceTone(c: string): BadgeTone {
  return c === 'HIGH' ? 'emerald' : c === 'MODERATE' ? 'sky' : 'amber';
}

export function confidenceLabel(c: string): string {
  return c === 'HIGH' ? 'High confidence' : c === 'MODERATE' ? 'Moderate confidence' : 'Insufficient data';
}

export function ScoreBadge({ row }: { row: LeaderboardRow }) {
  if (row.performanceScore === null) return <StatusBadge label="Not scored" tone="slate" />;
  const tone: BadgeTone = row.performanceScore >= 80 ? 'emerald' : row.performanceScore >= 70 ? 'sky' : row.performanceScore >= 60 ? 'amber' : 'rose';
  return <StatusBadge label={`${row.performanceScore.toFixed(1)} · ${row.performanceCategory}`} tone={tone} />;
}

function Bar({ value, benchmark, label }: { value: number | null; benchmark?: number | null; label: string }) {
  return (
    <div className="relative h-2.5 rounded-full bg-[#E4DCCB]" role="img" aria-label={`${label}: ${value === null ? 'no data' : value.toFixed(0)}${benchmark != null ? `, school average ${benchmark.toFixed(0)}` : ''}`}>
      {value !== null && <div className="h-2.5 rounded-full bg-[#B46A72]" style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />}
      {benchmark != null && <div className="absolute top-[-3px] h-4 w-0.5 bg-[#2D3A47]" style={{ left: `${Math.min(100, benchmark)}%` }} title={`School average ${benchmark.toFixed(0)}`} />}
    </div>
  );
}

export function ComponentBreakdown({ row, methodology }: { row: LeaderboardRow; methodology: Methodology }) {
  return (
    <div className="space-y-3">
      {Object.entries(methodology.weights).map(([key, weight]) => {
        const value = row.components[key];
        const sample = row.sampleCounts[key] ?? 0;
        const min = methodology.minimumSamples[key];
        const meta = COMPONENT_LABELS[key] || { label: key, help: '' };
        return (
          <div key={key}>
            <div className="mb-1 flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-1 font-medium">
                {meta.label} <HelpTip text={meta.help} />
                <span className="text-xs font-normal text-[#374151]">weight {(weight * 100).toFixed(0)}%</span>
              </span>
              <span className="text-xs tabular-nums text-[#374151]">
                {value === null || value === undefined ? `Not scored (n=${sample}${min ? `, needs ${min}` : ''})` : `${value.toFixed(1)} (n=${sample})`}
              </span>
            </div>
            <Bar value={value ?? null} label={meta.label} />
          </div>
        );
      })}
    </div>
  );
}

function Trend({ data }: { data: InstructorAnalytics['trend'] }) {
  if (!data.length) return <p className="text-sm text-[#374151]">No completed lessons recorded yet.</p>;
  const max = Math.max(...data.map((d) => d.completed_lessons), 1);
  return (
    <div>
      <div className="flex h-36 items-end gap-2" role="img" aria-label={`Monthly completed lessons: ${data.map((d) => `${d.month} ${d.completed_lessons}`).join(', ')}`}>
        {data.slice(-12).map((d) => (
          <div key={d.month} className="flex flex-1 flex-col items-center gap-1" title={`${d.month}: ${d.completed_lessons} lessons${d.average_rating ? `, rating ${d.average_rating.toFixed(2)}` : ''}`}>
            <span className="text-[10px] tabular-nums text-[#374151]">{d.average_rating ? `★${d.average_rating.toFixed(1)}` : ''}</span>
            <div className="w-full rounded-t-md bg-[#A9B7C6]" style={{ height: `${(d.completed_lessons / max) * 96}px` }} />
            <span className="text-[10px] text-[#374151]">{d.month.slice(2)}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-[#374151]">Bars: completed lessons per month · ★ average learner rating that month</p>
    </div>
  );
}

export default function InstructorAnalyticsDetail({ data, showNames }: { data: InstructorAnalytics; showNames: boolean }) {
  const row = data.instructor;
  const b: Benchmarks = data.schoolBenchmarks;
  const metric = (label: string, value: string, avg: string | null, help?: string) => (
    <div className="rounded-xl border border-[#E4DCCB] p-3">
      <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[#374151]">{label}{help && <HelpTip text={help} />}</p>
      <p className="mt-1 text-xl font-bold tabular-nums">{value}</p>
      {avg && <p className="text-xs text-[#374151]">School avg {avg}</p>}
    </div>
  );
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <ScoreBadge row={row} />
        <StatusBadge label={confidenceLabel(row.dataConfidence)} tone={confidenceTone(row.dataConfidence)} />
        {row.rank !== null && <StatusBadge label={`Rank #${row.rank}${data.rankedInstructors ? ` of ${data.rankedInstructors}` : ''}`} tone="teal" />}
        {row.rank === null && <StatusBadge label="Unranked" tone="slate" />}
      </div>
      {row.confidenceNotes && <p className="text-xs text-[#374151]">Evidence gaps: {row.confidenceNotes}</p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metric('Lesson completion', formatPercent(row.lessonCompletionPct), b.lessonCompletionPct !== null ? formatPercent(b.lessonCompletionPct) : null, `${row.completedLessons} of ${row.dueLessons} due lessons`)}
        {metric('Learner rating', row.averageRating !== null ? `${row.averageRating.toFixed(2)}/5` : '—', b.averageRating !== null ? b.averageRating.toFixed(2) : null, `${row.feedbackCount} ratings`)}
        {metric('Licence approval', formatPercent(row.licenceSuccessPct), b.licenceSuccessPct !== null ? formatPercent(b.licenceSuccessPct) : null, `${row.licenceApproved} approved of ${row.licenceDecided} decided`)}
        {metric('Session reliability', formatPercent(row.sessionReliabilityPct), b.sessionReliabilityPct !== null ? formatPercent(b.sessionReliabilityPct) : null)}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ContentCard title="Score breakdown" subtitle="Components below their minimum sample are left out rather than guessed">
          <ComponentBreakdown row={row} methodology={data.methodology} />
        </ContentCard>
        <ContentCard title="Monthly trend" icon={TrendingUp}>
          <Trend data={data.trend} />
        </ContentCard>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ContentCard title="Recommendations" icon={Lightbulb}>
          {data.recommendations.length === 0 ? (
            <p className="text-sm text-[#374151]">No recommendations — keep going.</p>
          ) : (
            <ul className="space-y-3">
              {data.recommendations.map((r, i) => (
                <li key={i} className="rounded-xl bg-[#FFF7E6] p-3 text-sm">
                  <p className="font-medium">{r.recommendation}</p>
                  <p className="mt-1 text-xs text-[#374151]">{r.evidence}</p>
                </li>
              ))}
            </ul>
          )}
        </ContentCard>
        <ContentCard title="Recent learner feedback" icon={MessageSquareText} noPadding>
          {data.feedback.length === 0 ? (
            <p className="px-5 py-6 text-sm text-[#374151]">No feedback yet.</p>
          ) : (
            <ul className="max-h-80 divide-y divide-[#E4DCCB]/60 overflow-y-auto">
              {data.feedback.map((f, i) => (
                <li key={i} className="px-5 py-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{'★'.repeat(f.rating)}<span className="text-[#E4DCCB]">{'★'.repeat(5 - f.rating)}</span></span>
                    <span className="text-xs text-[#374151]">{showNames && f.learnerName ? `${f.learnerName} · ` : ''}{formatDate(f.submittedAt)}</span>
                  </div>
                  {f.comment && <p className="mt-1 text-[#2D3A47]">{f.comment}</p>}
                </li>
              ))}
            </ul>
          )}
        </ContentCard>
      </div>
    </div>
  );
}
