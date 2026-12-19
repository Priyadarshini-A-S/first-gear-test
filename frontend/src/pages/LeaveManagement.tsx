import { useState } from 'react';
import type { FormEvent } from 'react';
import { CalendarOff, Plus } from 'lucide-react';
import ContentCard from '../components/common/ContentCard';
import DataTable from '../components/common/DataTable';
import type { TableColumn } from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatusBadge from '../components/common/StatusBadge';
import type { BadgeTone } from '../components/common/StatusBadge';
import { Button, ConfirmDialog, ErrorState, FILTER_SELECT_CLASS, LoadingState, Notice, Pagination, Tabs, TextAreaField, TextField, useFlash } from '../components/common/ui';
import { useAuth } from '../context/AuthContext';
import { useApi, useDebounced } from '../hooks/useApi';
import { ApiError, api, errorMessage } from '../lib/api';
import { formatDate, formatDateTime, titleCase, todayIso } from '../lib/format';

interface LeaveRequest {
  id: string;
  kind: 'EMPLOYEE_LEAVE' | 'LEARNER_ABSENCE';
  requesterUserId: string;
  requesterName: string;
  requesterRole: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  decidedBy: string | null;
  decidedAt: string | null;
  decisionRemarks: string | null;
  createdAt: string;
  affectedLessons: number;
}

const STATUS: Record<LeaveRequest['status'], { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Pending', tone: 'amber' },
  APPROVED: { label: 'Approved', tone: 'emerald' },
  REJECTED: { label: 'Rejected', tone: 'rose' },
  CANCELLED: { label: 'Cancelled', tone: 'slate' },
};

export default function LeaveManagement() {
  const { user } = useAuth();
  return user?.role === 'admin' ? <AdminLeaveView /> : <MyRequestsView isLearner={user?.role === 'learner'} />;
}

function AdminLeaveView() {
  const [kind, setKind] = useState<'EMPLOYEE_LEAVE' | 'LEARNER_ABSENCE'>('EMPLOYEE_LEAVE');
  const [status, setStatus] = useState('PENDING');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const [deciding, setDeciding] = useState<{ request: LeaveRequest; decision: 'APPROVED' | 'REJECTED' } | null>(null);
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const { flash, success, error: flashError } = useFlash();
  const { data, loading, error, reload } = useApi(() => api.getPaged<LeaveRequest>('/leave', { kind, status, search: q, page, pageSize: 25 }), [kind, status, q, page]);

  const decide = async () => {
    if (!deciding) return;
    setBusy(true);
    try {
      await api.patch(`/leave/${deciding.request.id}/decision`, { status: deciding.decision, remarks: remarks || undefined });
      success(`Request ${deciding.decision === 'APPROVED' ? 'approved' : 'rejected'}.`);
      setDeciding(null);
      setRemarks('');
      reload();
    } catch (err) {
      flashError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const columns: TableColumn<LeaveRequest>[] = [
    { key: 'who', header: 'Requested by', render: (r) => <div><p className="font-medium">{r.requesterName}</p><p className="text-xs text-[#374151]">{titleCase(r.requesterRole)} · {formatDate(r.createdAt)}</p></div> },
    { key: 'dates', header: 'Dates', render: (r) => <span className="tabular-nums">{formatDate(r.fromDate)}{r.toDate !== r.fromDate ? ` – ${formatDate(r.toDate)}` : ''}</span> },
    { key: 'reason', header: 'Reason', render: (r) => <span className="text-sm">{r.reason}</span> },
    {
      key: 'impact',
      header: 'Scheduled lessons in range',
      render: (r) => (r.affectedLessons ? <StatusBadge label={`${r.affectedLessons} lesson${r.affectedLessons > 1 ? 's' : ''} to reschedule`} tone="amber" /> : <span className="text-xs text-[#374151]">None</span>),
    },
    { key: 'status', header: 'Status', render: (r) => <div><StatusBadge label={STATUS[r.status].label} tone={STATUS[r.status].tone} />{r.decidedBy && <p className="mt-1 text-xs text-[#374151]">{r.decidedBy}{r.decisionRemarks ? `: ${r.decisionRemarks}` : ''}</p>}</div> },
    {
      key: 'act',
      header: '',
      render: (r) =>
        r.status === 'PENDING' ? (
          <div className="flex gap-1.5">
            <Button size="sm" onClick={() => setDeciding({ request: r, decision: 'APPROVED' })}>Approve</Button>
            <Button size="sm" variant="secondary" onClick={() => setDeciding({ request: r, decision: 'REJECTED' })}>Reject</Button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5" data-tour="page-leave">
      <PageHeader title="Leave Management" description="Review staff and instructor leave, and learner absence notices. Approving instructor leave does not move lessons automatically; reschedule them from Lessons & Scheduling." />
      {flash}
      <Tabs ariaLabel="Request type" value={kind} onChange={(v) => { setKind(v); setPage(1); }} tabs={[{ value: 'EMPLOYEE_LEAVE', label: 'Staff & instructor leave' }, { value: 'LEARNER_ABSENCE', label: 'Learner absences' }]} />
      <SearchFilterBar
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search name or reason"
        filters={
          <select aria-label="Status" className={FILTER_SELECT_CLASS} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        }
      />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data ? <LoadingState /> : data && (
        <>
          <DataTable columns={columns} data={data.data} keyExtractor={(r) => r.id} emptyTitle="No requests" emptyDescription="" />
          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
        </>
      )}
      <ConfirmDialog
        isOpen={Boolean(deciding)}
        title={deciding?.decision === 'APPROVED' ? 'Approve request' : 'Reject request'}
        tone={deciding?.decision === 'REJECTED' ? 'danger' : 'primary'}
        confirmLabel={deciding?.decision === 'APPROVED' ? 'Approve' : 'Reject'}
        loading={busy}
        onConfirm={decide}
        onClose={() => setDeciding(null)}
        message={
          deciding && (
            <div className="space-y-2">
              <p>{deciding.request.requesterName}: {formatDate(deciding.request.fromDate)} – {formatDate(deciding.request.toDate)}.</p>
              {deciding.decision === 'APPROVED' && deciding.request.affectedLessons > 0 && (
                <Notice tone="warning">{deciding.request.affectedLessons} scheduled lesson(s) fall in this period. Reschedule or cancel them after approving.</Notice>
              )}
            </div>
          )
        }
      >
        <TextAreaField label="Remarks (optional)" rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={500} />
      </ConfirmDialog>
    </div>
  );
}

function MyRequestsView({ isLearner }: { isLearner: boolean }) {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [cancelling, setCancelling] = useState<LeaveRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const { flash, success, error: flashError } = useFlash();
  const { data, loading, error, reload } = useApi(() => api.getPaged<LeaveRequest>('/leave', { page, pageSize: 20 }), [page]);
  const title = isLearner ? 'My Absence Requests' : 'My Leave Requests';

  const cancel = async () => {
    if (!cancelling) return;
    setBusy(true);
    try {
      await api.post(`/leave/${cancelling.id}/cancel`);
      success('Request cancelled.');
      setCancelling(null);
      reload();
    } catch (err) {
      flashError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5" data-tour="page-leave">
      <PageHeader
        title={title}
        description={isLearner ? 'Let the school know in advance when you cannot attend, so your lessons can be rearranged.' : 'Request leave and follow its approval. The admin sees any lessons affected by your dates.'}
        actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>{isLearner ? 'Report absence' : 'Request leave'}</Button>}
      />
      {flash}
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <LoadingState />}
      {data && data.data.length === 0 && (
        <ContentCard><p className="py-6 text-center text-sm text-[#374151]">No requests yet.</p></ContentCard>
      )}
      <div className="space-y-3">
        {data?.data.map((r) => (
          <ContentCard key={r.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 font-medium"><CalendarOff className="h-4 w-4" />{formatDate(r.fromDate)}{r.toDate !== r.fromDate ? ` – ${formatDate(r.toDate)}` : ''}</p>
                <p className="mt-1 text-sm">{r.reason}</p>
                {r.affectedLessons > 0 && r.status !== 'CANCELLED' && <p className="mt-1 text-xs text-[#374151]">{r.affectedLessons} scheduled lesson(s) in this period.</p>}
                {r.decidedAt && <p className="mt-1 text-xs text-[#374151]">{STATUS[r.status].label} by {r.decidedBy} on {formatDateTime(r.decidedAt)}{r.decisionRemarks ? ` — ${r.decisionRemarks}` : ''}</p>}
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge label={STATUS[r.status].label} tone={STATUS[r.status].tone} />
                {r.status === 'PENDING' && <Button size="sm" variant="secondary" onClick={() => setCancelling(r)}>Cancel</Button>}
              </div>
            </div>
          </ContentCard>
        ))}
      </div>
      {data && <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />}
      <NewRequestModal isOpen={open} isLearner={isLearner} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); success('Request submitted.'); reload(); }} />
      <ConfirmDialog isOpen={Boolean(cancelling)} title="Cancel request" confirmLabel="Cancel request" tone="danger" loading={busy} onConfirm={cancel} onClose={() => setCancelling(null)} message="Withdraw this request?" />
    </div>
  );
}

function NewRequestModal({ isOpen, isLearner, onClose, onSaved }: { isOpen: boolean; isLearner: boolean; onClose: () => void; onSaved: () => void }) {
  const [fromDate, setFromDate] = useState(todayIso());
  const [toDate, setToDate] = useState(todayIso());
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (toDate < fromDate) return setErrors({ toDate: 'End date must be on or after the start date.' });
    setSaving(true);
    try {
      await api.post('/leave', { fromDate, toDate, reason });
      setReason('');
      onSaved();
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors());
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal isOpen={isOpen} title={isLearner ? 'Report an absence' : 'Request leave'} onClose={onClose} maxWidthClass="max-w-md">
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        <div className="grid grid-cols-2 gap-4">
          <TextField label="From" type="date" min={todayIso()} required value={fromDate} onChange={(e) => setFromDate(e.target.value)} error={errors.fromDate} />
          <TextField label="To" type="date" min={fromDate} required value={toDate} onChange={(e) => setToDate(e.target.value)} error={errors.toDate} />
        </div>
        <TextAreaField label="Reason" required value={reason} onChange={(e) => setReason(e.target.value)} error={errors.reason} maxLength={500} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Submit</Button>
        </div>
      </form>
    </Modal>
  );
}
