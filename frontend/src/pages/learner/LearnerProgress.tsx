import { useMemo } from 'react';
import { TrendingUp } from 'lucide-react';
import ContentCard from '../../components/common/ContentCard';
import PageHeader from '../../components/common/PageHeader';
import { ErrorState, HelpTip, LoadingState } from '../../components/common/ui';
import { useApi } from '../../hooks/useApi';
import { api } from '../../lib/api';
import { SKILLS, formatDate } from '../../lib/format';
import type { Lesson, SkillScores } from '../../types/api';

export default function LearnerProgress() {
  const { data, loading, error, reload } = useApi(
    () => api.getPaged<Lesson>('/lessons', { status: 'COMPLETED', pageSize: 200, sort: 'startAt', order: 'asc' }).then((r) => r.data),
    []
  );
  const recorded = useMemo(() => (data || []).filter((l) => l.record), [data]);

  const skillSummary = SKILLS.map((s) => {
    const values = recorded
      .map((l) => l.record?.skillScores?.[s.key as keyof SkillScores])
      .filter((v): v is number => typeof v === 'number');
    return { ...s, first: values[0], latest: values[values.length - 1], count: values.length, values };
  });

  return (
    <div className="mx-auto max-w-5xl space-y-5" data-tour="page-my-progress">
      <PageHeader title="My Progress" description="How your driving skills have developed, based on your instructors' assessments." />
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && (
        <>
          <ContentCard title="Skill scores" subtitle={`${recorded.length} assessed lesson${recorded.length === 1 ? '' : 's'}`} icon={TrendingUp} headerAction={<HelpTip text="Scores run from 1 (needs practice) to 5 (test-ready). The bar shows your latest score; the change is since your first assessment." />}>
            {recorded.length === 0 ? (
              <p className="text-sm text-[#374151]">Scores will appear once your instructor records an assessment.</p>
            ) : (
              <div className="space-y-4">
                {skillSummary.map((s) => (
                  <div key={s.key}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{s.label}</span>
                      <span className="tabular-nums text-xs text-[#374151]">
                        {s.latest !== undefined ? `${s.latest}/5` : 'Not assessed'}
                        {s.count >= 2 && s.first !== undefined && s.latest !== undefined && (
                          <span className={`ml-2 font-semibold ${s.latest - s.first >= 0 ? 'text-[#5F7143]' : 'text-rose-700'}`}>
                            {s.latest - s.first >= 0 ? '+' : ''}{s.latest - s.first} since first
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-[#E4DCCB]" aria-hidden>
                      <div className="h-2 rounded-full bg-[#B46A72]" style={{ width: `${((s.latest || 0) / 5) * 100}%` }} />
                    </div>
                    {s.values.length > 1 && (
                      <div className="mt-1 flex items-end gap-0.5" aria-label={`${s.label} history: ${s.values.join(', ')}`}>
                        {s.values.slice(-20).map((v, i) => (
                          <span key={i} className="w-2 rounded-sm bg-[#A9B7C6]" style={{ height: `${v * 4}px` }} />
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </ContentCard>

          <ContentCard title="Instructor notes" noPadding>
            {recorded.length === 0 ? (
              <p className="px-5 py-6 text-sm text-[#374151]">No notes yet.</p>
            ) : (
              <ul className="divide-y divide-[#E4DCCB]/60">
                {[...recorded].reverse().map((l) => (
                  <li key={l.id} className="px-5 py-3 text-sm">
                    <p className="font-medium">{formatDate(l.startAt)} · {l.instructorName}</p>
                    {l.record?.topics && <p className="text-xs text-[#374151]">Covered: {l.record.topics}</p>}
                    {l.record?.remarks && <p className="mt-1">{l.record.remarks}</p>}
                    {l.record?.progressNotes && <p className="mt-1 text-xs">Next focus: {l.record.progressNotes}</p>}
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
