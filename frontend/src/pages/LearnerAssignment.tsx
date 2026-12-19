import { useState } from 'react';
import DataTable from '../components/common/DataTable';
import type { TableColumn } from '../components/common/DataTable';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatusBadge from '../components/common/StatusBadge';
import { ErrorState, FILTER_SELECT_CLASS, HelpTip, LoadingState, Pagination, useFlash } from '../components/common/ui';
import { useApi, useDebounced } from '../hooks/useApi';
import { api, errorMessage } from '../lib/api';
import type { Instructor, Learner } from '../types/api';

export default function LearnerAssignment() {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'unassigned' | 'all' | string>('unassigned');
  const [page, setPage] = useState(1);
  const [saving, setSaving] = useState<string | null>(null);
  const q = useDebounced(search);
  const { flash, success, error: flashError } = useFlash();
  const instructors = useApi(() => api.getPaged<Instructor>('/instructors', { activeOnly: true, pageSize: 200 }).then((r) => r.data), []);
  const { data, loading, error, reload } = useApi(
    () =>
      api.getPaged<Learner>('/learners', {
        search: q,
        status: 'active',
        unassigned: filter === 'unassigned' ? true : undefined,
        primaryInstructorId: filter !== 'unassigned' && filter !== 'all' ? filter : undefined,
        page,
        pageSize: 25,
      }),
    [q, filter, page]
  );

  const assign = async (learner: Learner, instructorId: string) => {
    setSaving(learner.id);
    try {
      await api.patch(`/learners/${learner.id}/primary-instructor`, { instructorId: instructorId || null });
      const name = instructors.data?.find((i) => i.id === instructorId)?.name;
      success(instructorId ? `${learner.name} assigned to ${name}.` : `${learner.name} is now unassigned.`);
      reload();
      instructors.reload();
    } catch (err) {
      flashError(errorMessage(err));
    } finally {
      setSaving(null);
    }
  };

  const columns: TableColumn<Learner>[] = [
    { key: 'name', header: 'Learner', render: (l) => <div><p className="font-medium">{l.name}</p><p className="text-xs text-[#374151]">{l.phone}</p></div> },
    { key: 'course', header: 'Course', render: (l) => l.courseNames || <span className="text-xs text-[#374151]">Not enrolled</span> },
    { key: 'progress', header: 'Lessons', render: (l) => <span className="tabular-nums">{l.completedLessons}/{l.totalLessons || '—'}</span> },
    { key: 'current', header: 'Current', render: (l) => (l.primaryInstructorName ? l.primaryInstructorName : <StatusBadge label="Unassigned" tone="amber" />) },
    {
      key: 'assign',
      header: 'Primary instructor',
      render: (l) => {
        const needsMcwg = /two/i.test(l.courseNames || '');
        const needsLmv = /car/i.test(l.courseNames || '');
        return (
          <select
            aria-label={`Primary instructor for ${l.name}`}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm disabled:opacity-60"
            value={l.primaryInstructorId || ''}
            disabled={saving === l.id}
            onChange={(e) => assign(l, e.target.value)}
          >
            <option value="">— Unassigned —</option>
            {(instructors.data || [])
              .filter((i) => i.status === 'ACTIVE' && (!needsMcwg || i.qualifications.includes('MCWG')) && (!needsLmv || i.qualifications.includes('LMV')))
              .map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.primaryLearners} learners)
                </option>
              ))}
          </select>
        );
      },
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5" data-tour="page-learner-assignment">
      <PageHeader title="Learner Assignment" description="Give each learner a primary instructor. The scheduler pre-selects them, and their analytics use these learners." />
      {flash}
      <SearchFilterBar
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search learners"
        filters={
          <>
            <select aria-label="Filter" className={FILTER_SELECT_CLASS} value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }}>
              <option value="unassigned">Unassigned learners</option>
              <option value="all">All active learners</option>
              {(instructors.data || []).map((i) => <option key={i.id} value={i.id}>Assigned to {i.name}</option>)}
            </select>
            <HelpTip text="Only instructors qualified for the learner's course vehicle (car or two-wheeler) are offered. The number shows each instructor's current primary learners, to help balance workload." />
          </>
        }
      />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data ? <LoadingState /> : data && (
        <>
          <DataTable columns={columns} data={data.data} keyExtractor={(l) => l.id} emptyTitle={filter === 'unassigned' ? 'Every active learner has a primary instructor' : 'No learners found'} emptyDescription="" />
          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
        </>
      )}
    </div>
  );
}
