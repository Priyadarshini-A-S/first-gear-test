import { useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import type { TableColumn } from '../components/common/DataTable';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatusBadge from '../components/common/StatusBadge';
import { Button, ConfirmDialog, ErrorState, FILTER_SELECT_CLASS, LoadingState, Pagination, Tabs, TextAreaField, Tooltip, useFlash } from '../components/common/ui';
import LessonRecordModal from '../components/lessons/LessonRecordModal';
import ScheduleLessonModal from '../components/lessons/ScheduleLessonModal';
import { useApi, useDebounced } from '../hooks/useApi';
import { api, errorMessage } from '../lib/api';
import { LESSON_STATUS, LESSON_TYPE_LABEL, formatDate, formatTime, toDate } from '../lib/format';
import type { Instructor, Lesson } from '../types/api';

type View = 'UPCOMING' | 'PAST' | 'CANCELLED' | 'ALL';

export default function Bookings() {
  const [view, setView] = useState<View>('UPCOMING');
  const [search, setSearch] = useState('');
  const [instructorId, setInstructorId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [editing, setEditing] = useState<Lesson | null>(null);
  const [cancelling, setCancelling] = useState<Lesson | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [completing, setCompleting] = useState<Lesson | null>(null);
  const [busy, setBusy] = useState(false);
  const { flash, success, error: flashError } = useFlash();

  const instructors = useApi(() => api.getPaged<Instructor>('/instructors', { pageSize: 200 }).then((r) => r.data), []);
  const { data, loading, error, reload } = useApi(
    () =>
      api.getPaged<Lesson>('/lessons', {
        status: view === 'ALL' ? undefined : view,
        search: q,
        instructorId,
        from,
        to,
        page,
        pageSize: 25,
        sort: 'startAt',
        order: view === 'UPCOMING' ? 'asc' : 'desc',
      }),
    [view, q, instructorId, from, to, page]
  );

  const now = Date.now();
  const doCancel = async () => {
    if (!cancelling) return;
    setBusy(true);
    try {
      const res = await api.post<Lesson>(`/lessons/${cancelling.id}/cancel`, { reason: cancelReason || undefined });
      success(`Lesson cancelled (${LESSON_STATUS[res.data.status].label.toLowerCase()}).`);
      setCancelling(null);
      setCancelReason('');
      reload();
    } catch (err) {
      flashError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const markNoShow = async (l: Lesson) => {
    try {
      await api.post(`/lessons/${l.id}/no-show`, {});
      success(`${l.learnerName} marked absent.`);
      reload();
    } catch (err) {
      flashError(errorMessage(err));
    }
  };

  const columns: TableColumn<Lesson>[] = [
    {
      key: 'when',
      header: 'Date & time',
      render: (l) => (
        <div className="tabular-nums">
          <p className="font-medium">{formatDate(l.startAt)}</p>
          <p className="text-xs text-[#374151]">{formatTime(l.startAt)}–{formatTime(l.endAt)} · {l.durationMinutes} min</p>
        </div>
      ),
    },
    { key: 'learner', header: 'Learner', render: (l) => <div><p className="font-medium">{l.learnerName}</p><p className="text-xs text-[#374151]">{l.courseName || '—'}</p></div> },
    { key: 'instructor', header: 'Instructor', render: (l) => l.instructorName },
    { key: 'vehicle', header: 'Vehicle', render: (l) => <div><p>{l.vehicleRegistration}</p><p className="text-xs text-[#374151]">{l.vehicleModel}</p></div> },
    { key: 'type', header: 'Type', render: (l) => <span className="text-sm">{LESSON_TYPE_LABEL[l.lessonType]}</span> },
    { key: 'status', header: 'Status', render: (l) => <StatusBadge label={LESSON_STATUS[l.status].label} tone={LESSON_STATUS[l.status].tone} /> },
    {
      key: 'actions',
      header: '',
      render: (l) => {
        if (l.status !== 'SCHEDULED') return null;
        const started = (toDate(l.startAt)?.getTime() || 0) <= now;
        return (
          <div className="flex flex-wrap gap-1.5">
            {!started && (
              <Tooltip text="Change time, instructor or vehicle (conflicts are re-checked)">
                <Button size="sm" variant="secondary" onClick={() => setEditing(l)}>Reschedule</Button>
              </Tooltip>
            )}
            {started && (
              <>
                <Button size="sm" onClick={() => setCompleting(l)}>Complete</Button>
                <Button size="sm" variant="secondary" onClick={() => markNoShow(l)}>Absent</Button>
              </>
            )}
            <Button size="sm" variant="ghost" onClick={() => setCancelling(l)}>Cancel</Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5" data-tour="page-bookings">
      <PageHeader
        title="Lessons & Scheduling"
        description="Schedule lessons, assign instructors and vehicles, and manage changes. Double-bookings are blocked automatically."
        actions={
          <Button data-tour="action-schedule-lesson" icon={<CalendarPlus className="h-4 w-4" />} onClick={() => setScheduleOpen(true)}>
            Schedule lesson
          </Button>
        }
      />
      {flash}
      <Tabs
        ariaLabel="Lesson view"
        value={view}
        onChange={(v) => { setView(v); setPage(1); }}
        tabs={[
          { value: 'UPCOMING', label: 'Upcoming' },
          { value: 'PAST', label: 'Past' },
          { value: 'CANCELLED', label: 'Cancelled' },
          { value: 'ALL', label: 'All' },
        ]}
      />
      <SearchFilterBar
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search learner, instructor or vehicle"
        filters={
          <>
            <label className="sr-only" htmlFor="f-instructor">Instructor</label>
            <select id="f-instructor" className={FILTER_SELECT_CLASS} value={instructorId} onChange={(e) => { setInstructorId(e.target.value); setPage(1); }}>
              <option value="">All instructors</option>
              {(instructors.data || []).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
            <label className="sr-only" htmlFor="f-from">From date</label>
            <input id="f-from" type="date" className={FILTER_SELECT_CLASS} value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
            <label className="sr-only" htmlFor="f-to">To date</label>
            <input id="f-to" type="date" className={FILTER_SELECT_CLASS} value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
          </>
        }
      />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data ? (
        <LoadingState label="Loading lessons…" />
      ) : (
        data && (
          <>
            <DataTable columns={columns} data={data.data} keyExtractor={(l) => l.id} emptyTitle="No lessons found" emptyDescription="Try another tab or adjust the filters." />
            <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
          </>
        )
      )}

      <ScheduleLessonModal
        isOpen={scheduleOpen || Boolean(editing)}
        lesson={editing}
        onClose={() => { setScheduleOpen(false); setEditing(null); }}
        onSaved={(l) => {
          success(editing ? 'Lesson updated.' : `Lesson scheduled for ${l.learnerName} on ${formatDate(l.startAt)} at ${formatTime(l.startAt)}.`);
          setScheduleOpen(false);
          setEditing(null);
          reload();
        }}
      />
      <LessonRecordModal
        lesson={completing}
        mode="complete"
        onClose={() => setCompleting(null)}
        onSaved={() => { success('Lesson completed.'); setCompleting(null); reload(); }}
      />
      <ConfirmDialog
        isOpen={Boolean(cancelling)}
        title="Cancel lesson"
        tone="danger"
        confirmLabel="Cancel lesson"
        loading={busy}
        onClose={() => setCancelling(null)}
        onConfirm={doCancel}
        message={
          cancelling && (
            <p>
              Cancel {cancelling.learnerName}'s lesson on {formatDate(cancelling.startAt)} at {formatTime(cancelling.startAt)}? Cancellations within 24 hours of the start are recorded as late.
            </p>
          )
        }
      >
        <TextAreaField label="Reason (optional)" rows={2} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} maxLength={500} />
      </ConfirmDialog>
    </div>
  );
}
