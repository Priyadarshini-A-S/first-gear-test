import { useState } from 'react';
import { CheckCircle2, ClipboardEdit, UserX } from 'lucide-react';
import ContentCard from '../../components/common/ContentCard';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import { Button, ConfirmDialog, ErrorState, HelpTip, LoadingState, Pagination, Tabs, Tooltip, useFlash } from '../../components/common/ui';
import LessonRecordModal from '../../components/lessons/LessonRecordModal';
import { useApi } from '../../hooks/useApi';
import { api, errorMessage } from '../../lib/api';
import { LESSON_STATUS, LESSON_TYPE_LABEL, formatDate, formatTime, toDate } from '../../lib/format';
import type { Lesson } from '../../types/api';

type View = 'UPCOMING' | 'PAST' | 'CANCELLED';

export default function InstructorBookings() {
  const [view, setView] = useState<View>('UPCOMING');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<{ lesson: Lesson; mode: 'complete' | 'record' } | null>(null);
  const [absent, setAbsent] = useState<Lesson | null>(null);
  const [busy, setBusy] = useState(false);
  const { flash, success, error: flashError } = useFlash();
  const { data, loading, error, reload } = useApi(
    () => api.getPaged<Lesson>('/lessons', { status: view, page, pageSize: 20, sort: 'startAt', order: view === 'UPCOMING' ? 'asc' : 'desc' }),
    [view, page]
  );
  const now = Date.now();

  const markAbsent = async () => {
    if (!absent) return;
    setBusy(true);
    try {
      await api.post(`/lessons/${absent.id}/no-show`, {});
      success(`${absent.learnerName} marked absent.`);
      setAbsent(null);
      reload();
    } catch (err) {
      flashError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5" data-tour="page-my-lessons">
      <PageHeader
        title="My Lessons"
        description="Your assigned lessons. After a lesson starts, mark it completed (with notes and skill scores) or record that the learner did not attend."
      />
      {flash}
      <Tabs
        ariaLabel="Lesson view"
        value={view}
        onChange={(v) => { setView(v); setPage(1); }}
        tabs={[
          { value: 'UPCOMING', label: 'Upcoming & today' },
          { value: 'PAST', label: 'Past' },
          { value: 'CANCELLED', label: 'Cancelled' },
        ]}
      />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <LoadingState />}
      {data && data.data.length === 0 && (
        <ContentCard>
          <p className="py-6 text-center text-sm text-[#374151]">No lessons in this view.</p>
        </ContentCard>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {data?.data.map((l) => {
          const started = (toDate(l.startAt)?.getTime() || 0) <= now;
          return (
            <ContentCard key={l.id}>
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{l.learnerName}</p>
                    <p className="text-xs text-[#374151]">{l.learnerPhone} · {l.courseName || 'Course not linked'}</p>
                  </div>
                  <StatusBadge label={LESSON_STATUS[l.status].label} tone={LESSON_STATUS[l.status].tone} />
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <div><dt className="text-xs text-[#374151]">When</dt><dd className="tabular-nums">{formatDate(l.startAt)}, {formatTime(l.startAt)}–{formatTime(l.endAt)}</dd></div>
                  <div><dt className="text-xs text-[#374151]">Vehicle</dt><dd>{l.vehicleRegistration} ({l.vehicleModel})</dd></div>
                  <div><dt className="text-xs text-[#374151]">Type</dt><dd>{LESSON_TYPE_LABEL[l.lessonType]} · {l.durationMinutes} min</dd></div>
                  {l.learnerFeedback && <div><dt className="text-xs text-[#374151]">Learner rating</dt><dd>{l.learnerFeedback.rating}/5</dd></div>}
                </dl>
                {l.notes && <p className="rounded-lg bg-[#FFF7E6] px-3 py-2 text-xs">Office note: {l.notes}</p>}
                {l.status === 'SCHEDULED' && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    {started ? (
                      <>
                        <Button size="sm" icon={<CheckCircle2 className="h-3.5 w-3.5" />} onClick={() => setModal({ lesson: l, mode: 'complete' })} data-tour="action-complete-lesson">
                          Mark completed
                        </Button>
                        <Button size="sm" variant="secondary" icon={<UserX className="h-3.5 w-3.5" />} onClick={() => setAbsent(l)}>
                          Learner absent
                        </Button>
                      </>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-[#374151]">
                        Actions unlock when the lesson starts.
                        <HelpTip text="Completion and absence can only be recorded once the lesson time has started. To change the time, contact the office." />
                      </span>
                    )}
                  </div>
                )}
                {l.status === 'COMPLETED' && (
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <span className="text-xs text-[#374151]">{l.record ? 'Notes recorded' : 'No notes yet'}</span>
                    <Tooltip text="Add feedback, progress notes and skill scores">
                      <Button size="sm" variant={l.record ? 'secondary' : 'primary'} icon={<ClipboardEdit className="h-3.5 w-3.5" />} onClick={() => setModal({ lesson: l, mode: 'record' })}>
                        {l.record ? 'Edit notes' : 'Add notes'}
                      </Button>
                    </Tooltip>
                  </div>
                )}
              </div>
            </ContentCard>
          );
        })}
      </div>
      {data && <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />}

      <LessonRecordModal
        lesson={modal?.lesson || null}
        mode={modal?.mode || 'record'}
        onClose={() => setModal(null)}
        onSaved={() => { success(modal?.mode === 'complete' ? 'Lesson marked completed.' : 'Lesson notes saved.'); setModal(null); reload(); }}
      />
      <ConfirmDialog
        isOpen={Boolean(absent)}
        title="Record learner absence"
        confirmLabel="Mark absent"
        loading={busy}
        onConfirm={markAbsent}
        onClose={() => setAbsent(null)}
        message={absent && <p>Record that {absent.learnerName} did not attend the lesson on {formatDate(absent.startAt)} at {formatTime(absent.startAt)}? This does not count against your completion rate.</p>}
      />
    </div>
  );
}
