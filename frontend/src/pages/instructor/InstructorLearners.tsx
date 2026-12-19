import { useState } from 'react';
import DataTable from '../../components/common/DataTable';
import type { TableColumn } from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import SearchFilterBar from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import { ErrorState, KeyValue, LoadingState, Pagination, ProgressBar } from '../../components/common/ui';
import { useApi, useDebounced } from '../../hooks/useApi';
import { api } from '../../lib/api';
import { LESSON_STATUS, LICENCE_STATUS, SKILLS, formatDate, formatDateTime } from '../../lib/format';
import type { Learner, Lesson, SkillScores } from '../../types/api';

export default function InstructorLearners() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const q = useDebounced(search);
  const { data, loading, error, reload } = useApi(() => api.getPaged<Learner>('/learners', { search: q, page, pageSize: 20 }), [q, page]);

  const columns: TableColumn<Learner>[] = [
    { key: 'name', header: 'Learner', render: (l) => <div><p className="font-medium">{l.name}</p><p className="text-xs text-[#374151]">{l.phone}</p></div> },
    { key: 'course', header: 'Course', render: (l) => l.courseNames || '—' },
    { key: 'progress', header: 'Progress', render: (l) => <span className="tabular-nums">{l.completedLessons}/{l.totalLessons || '—'} lessons</span> },
    { key: 'next', header: 'Next lesson', render: (l) => (l.nextLessonAt ? formatDateTime(l.nextLessonAt) : '—') },
    { key: 'licence', header: 'Licence', render: (l) => <StatusBadge label={LICENCE_STATUS[l.licenceStatus].label} tone={LICENCE_STATUS[l.licenceStatus].tone} /> },
    { key: 'primary', header: '', render: (l) => (l.primaryInstructorName ? <StatusBadge label="Primary learner" tone="teal" /> : null) },
    { key: 'open', header: '', render: (l) => <button type="button" onClick={() => setSelected(l.id)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 cursor-pointer">View</button> },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5" data-tour="page-my-learners">
      <PageHeader title="My Learners" description="Learners assigned to you as primary instructor or booked with you." />
      <SearchFilterBar searchValue={search} onSearchChange={(v) => { setSearch(v); setPage(1); }} searchPlaceholder="Search by name or phone" />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data ? <LoadingState /> : data && (
        <>
          <DataTable columns={columns} data={data.data} keyExtractor={(l) => l.id} emptyTitle="No learners assigned yet" />
          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
        </>
      )}
      <LearnerDetail learnerId={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function LearnerDetail({ learnerId, onClose }: { learnerId: string | null; onClose: () => void }) {
  const learner = useApi(() => (learnerId ? api.get<Learner>(`/learners/${learnerId}`) : Promise.resolve(null)), [learnerId]);
  const lessons = useApi(
    () => (learnerId ? api.getPaged<Lesson>('/lessons', { learnerId, pageSize: 10, sort: 'startAt', order: 'desc' }).then((r) => r.data) : Promise.resolve([])),
    [learnerId]
  );
  const l = learner.data;
  return (
    <Modal isOpen={Boolean(learnerId)} title={l?.name || 'Learner'} subtitle={l?.phone} onClose={onClose} maxWidthClass="max-w-2xl">
      {learner.loading && !l && <LoadingState />}
      {learner.error && <ErrorState message={learner.error} />}
      {l && (
        <div className="space-y-5">
          <dl className="grid grid-cols-2 gap-4">
            <KeyValue label="Licence status" value={<StatusBadge label={LICENCE_STATUS[l.licenceStatus].label} tone={LICENCE_STATUS[l.licenceStatus].tone} />} />
            <KeyValue label="Primary instructor" value={l.primaryInstructorName || '—'} />
          </dl>
          {l.enrollments?.map((e) => (
            <div key={e.id} className="rounded-xl border border-[#E4DCCB] p-3">
              <p className="mb-2 text-sm font-medium">{e.courseName}</p>
              <ProgressBar value={e.completedLessons} max={e.totalLessons} label="Lessons completed" />
            </div>
          ))}
          <div>
            <h4 className="mb-2 text-sm font-semibold">Your recent lessons with {l.name.split(' ')[0]}</h4>
            {lessons.data?.length ? (
              <ul className="divide-y divide-slate-100 text-sm">
                {lessons.data.map((ls) => (
                  <li key={ls.id} className="py-2">
                    <div className="flex items-center justify-between">
                      <span className="tabular-nums">{formatDate(ls.startAt)}</span>
                      <StatusBadge label={LESSON_STATUS[ls.status].label} tone={LESSON_STATUS[ls.status].tone} />
                    </div>
                    {ls.record && (
                      <p className="mt-1 text-xs text-[#374151]">
                        {SKILLS.filter((s) => ls.record?.skillScores?.[s.key as keyof SkillScores]).map((s) => `${s.label} ${ls.record?.skillScores[s.key as keyof SkillScores]}/5`).join(' · ')}
                        {ls.record.progressNotes ? ` — ${ls.record.progressNotes}` : ''}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[#374151]">No lessons yet.</p>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
