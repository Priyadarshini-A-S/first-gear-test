import { useMemo, useState } from 'react';
import DataTable from '../../components/common/DataTable';
import type { TableColumn } from '../../components/common/DataTable';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import { Button, ErrorState, LoadingState, Pagination, Tabs, useFlash } from '../../components/common/ui';
import LessonRecordModal from '../../components/lessons/LessonRecordModal';
import { useApi } from '../../hooks/useApi';
import { api } from '../../lib/api';
import { SKILLS, formatDate, formatTime } from '../../lib/format';
import type { Lesson, SkillScores } from '../../types/api';

type View = 'missing' | 'all';

export default function InstructorLessonRecords() {
  const [view, setView] = useState<View>('missing');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Lesson | null>(null);
  const { flash, success } = useFlash();
  const { data, loading, error, reload } = useApi(
    () => api.getPaged<Lesson>('/lessons', { status: 'COMPLETED', page, pageSize: view === 'missing' ? 200 : 25, sort: 'startAt', order: 'desc' }),
    [page, view]
  );
  const rows = useMemo(() => (data ? (view === 'missing' ? data.data.filter((l) => !l.record) : data.data) : []), [data, view]);

  const columns: TableColumn<Lesson>[] = [
    { key: 'date', header: 'Lesson', render: (l) => <div className="tabular-nums"><p className="font-medium">{formatDate(l.startAt)}</p><p className="text-xs text-[#374151]">{formatTime(l.startAt)} · {l.vehicleRegistration}</p></div> },
    { key: 'learner', header: 'Learner', render: (l) => l.learnerName },
    { key: 'topics', header: 'Topics', render: (l) => <span className="text-sm">{l.record?.topics || '—'}</span> },
    {
      key: 'skills',
      header: 'Skills',
      render: (l) =>
        l.record ? (
          <div className="flex flex-wrap gap-1">
            {SKILLS.filter((s) => l.record?.skillScores?.[s.key as keyof SkillScores]).map((s) => (
              <StatusBadge key={s.key} label={`${s.label.split(' ')[0]} ${l.record?.skillScores[s.key as keyof SkillScores]}`} tone="sky" />
            ))}
          </div>
        ) : (
          <StatusBadge label="Not recorded" tone="amber" />
        ),
    },
    { key: 'rating', header: 'Learner rating', render: (l) => (l.learnerFeedback ? `${l.learnerFeedback.rating}/5` : '—') },
    { key: 'edit', header: '', render: (l) => <Button size="sm" variant={l.record ? 'secondary' : 'primary'} onClick={() => setEditing(l)}>{l.record ? 'Edit' : 'Record'}</Button> },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5" data-tour="page-lesson-records">
      <PageHeader title="Lesson Records" description="Feedback, progress notes and skill assessments for your completed lessons. Learners see your feedback; scores feed their progress charts." />
      {flash}
      <Tabs ariaLabel="Records view" value={view} onChange={(v) => { setView(v); setPage(1); }} tabs={[{ value: 'missing', label: 'Needs notes' }, { value: 'all', label: 'All completed' }]} />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data ? <LoadingState /> : (
        <>
          <DataTable columns={columns} data={rows} keyExtractor={(l) => l.id} emptyTitle={view === 'missing' ? 'All completed lessons have notes' : 'No completed lessons yet'} emptyDescription="" />
          {view === 'all' && data && <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />}
        </>
      )}
      <LessonRecordModal lesson={editing} mode="record" onClose={() => setEditing(null)} onSaved={() => { success('Lesson record saved.'); setEditing(null); reload(); }} />
    </div>
  );
}
