import { useState } from 'react';
import { Link } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import type { TableColumn } from '../components/common/DataTable';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatusBadge from '../components/common/StatusBadge';
import { ErrorState, FILTER_SELECT_CLASS, HelpTip, LoadingState, Pagination } from '../components/common/ui';
import LearnerProfileModal from '../components/learners/LearnerProfileModal';
import { useApi, useDebounced } from '../hooks/useApi';
import { api } from '../lib/api';
import { LICENCE_STATUS, formatCurrency, formatDateTime } from '../lib/format';
import type { Learner } from '../types/api';

export default function Learners() {
  const [search, setSearch] = useState('');
  const [licence, setLicence] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const q = useDebounced(search);

  const { data, loading, error, reload } = useApi(
    () => api.getPaged<Learner>('/learners', { search: q, licenceStatus: licence, status, page, pageSize: 20 }),
    [q, licence, status, page]
  );

  const columns: TableColumn<Learner>[] = [
    {
      key: 'name',
      header: 'Learner',
      render: (l) => (
        <div>
          <p className="font-medium">{l.name}</p>
          <p className="text-xs text-[#374151]">{l.email} · {l.phone}</p>
        </div>
      ),
    },
    { key: 'course', header: 'Course', render: (l) => <span className="text-sm">{l.courseNames || 'Not enrolled'}</span> },
    {
      key: 'progress',
      header: 'Lessons',
      render: (l) => (
        <span className="tabular-nums text-sm">
          {l.completedLessons}/{l.totalLessons || '—'}
          {l.nextLessonAt && <span className="block text-xs text-[#374151]">Next {formatDateTime(l.nextLessonAt)}</span>}
        </span>
      ),
    },
    { key: 'instructor', header: 'Primary instructor', render: (l) => l.primaryInstructorName || <span className="text-xs text-[#374151]">Unassigned</span> },
    { key: 'balance', header: 'Balance', render: (l) => <span className={`tabular-nums ${l.balance ? 'font-semibold' : ''}`}>{formatCurrency(l.balance)}</span> },
    {
      key: 'licence',
      header: 'Licence',
      render: (l) => <StatusBadge label={LICENCE_STATUS[l.licenceStatus].label} tone={LICENCE_STATUS[l.licenceStatus].tone} />,
    },
    {
      key: 'account',
      header: 'Account',
      render: (l) => <StatusBadge label={l.isActive ? 'Active' : 'Inactive'} tone={l.isActive ? 'emerald' : 'slate'} dot />,
    },
    {
      key: 'actions',
      header: '',
      render: (l) => (
        <button type="button" onClick={() => setSelected(l.id)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 cursor-pointer">
          Open
        </button>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5" data-tour="page-learners">
      <PageHeader
        title="Learners"
        description="Register learners, enrol them in courses, track balances and update licence status."
        actions={
          <Link to="/register" data-tour="action-register-learner" className="inline-flex items-center gap-1.5 rounded-lg bg-[#B46A72] px-4 py-2 text-sm font-medium text-white hover:bg-[#9C565E]">
            <UserPlus className="h-4 w-4" /> Register learner
          </Link>
        }
      />
      <SearchFilterBar
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search by name, email or phone"
        filters={
          <>
            <label className="sr-only" htmlFor="licence-filter">Licence status</label>
            <select id="licence-filter" className={FILTER_SELECT_CLASS} value={licence} onChange={(e) => { setLicence(e.target.value); setPage(1); }}>
              <option value="">All licence statuses</option>
              {Object.entries(LICENCE_STATUS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
            <label className="sr-only" htmlFor="status-filter">Account status</label>
            <select id="status-filter" className={FILTER_SELECT_CLASS} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="">All accounts</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <HelpTip text="Open a learner to see enrollments and balances, edit details, enrol them in another course or change their licence status." />
          </>
        }
      />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data ? (
        <LoadingState label="Loading learners…" />
      ) : (
        data && (
          <>
            <DataTable columns={columns} data={data.data} keyExtractor={(l) => l.id} emptyTitle="No learners found" />
            <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
          </>
        )
      )}
      <LearnerProfileModal learnerId={selected} onClose={() => setSelected(null)} onChanged={reload} />
    </div>
  );
}
