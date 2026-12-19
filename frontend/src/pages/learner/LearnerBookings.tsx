import { useState } from 'react';
import { Car, Clock, MessageSquareText, Star, UserRound } from 'lucide-react';
import ContentCard from '../../components/common/ContentCard';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import { Button, ConfirmDialog, ErrorState, LoadingState, Pagination, Tabs, TextAreaField, useFlash } from '../../components/common/ui';
import Modal from '../../components/common/Modal';
import { useApi } from '../../hooks/useApi';
import { api, errorMessage } from '../../lib/api';
import { LESSON_STATUS, LESSON_TYPE_LABEL, SKILLS, formatDate, formatTime } from '../../lib/format';
import type { Lesson, SkillScores } from '../../types/api';

type View = 'UPCOMING' | 'COMPLETED' | 'CANCELLED';

export default function LearnerBookings() {
  const [view, setView] = useState<View>('UPCOMING');
  const [page, setPage] = useState(1);
  const [cancelling, setCancelling] = useState<Lesson | null>(null);
  const [rating, setRating] = useState<Lesson | null>(null);
  const [busy, setBusy] = useState(false);
  const { flash, success, error: flashError } = useFlash();
  const { data, loading, error, reload } = useApi(
    () => api.getPaged<Lesson>('/lessons', { status: view, page, pageSize: 12, sort: 'startAt', order: view === 'UPCOMING' ? 'asc' : 'desc' }),
    [view, page]
  );

  const cancel = async () => {
    if (!cancelling) return;
    setBusy(true);
    try {
      const res = await api.post<Lesson>(`/lessons/${cancelling.id}/cancel`, { reason: 'Cancelled by learner' });
      success(res.data.status === 'CANCELLED_LATE' ? 'Lesson cancelled. It was within 24 hours of the start, so it is recorded as a late cancellation.' : 'Lesson cancelled.');
      setCancelling(null);
      reload();
    } catch (err) {
      flashError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5" data-tour="page-my-lessons">
      <PageHeader title="My Lessons" description="Your upcoming, completed and cancelled lessons with your instructor's feedback." />
      {flash}
      <Tabs
        ariaLabel="Lesson view"
        value={view}
        onChange={(v) => { setView(v); setPage(1); }}
        tabs={[
          { value: 'UPCOMING', label: 'Upcoming' },
          { value: 'COMPLETED', label: 'Completed' },
          { value: 'CANCELLED', label: 'Cancelled' },
        ]}
      />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <LoadingState />}
      {data && data.data.length === 0 && (
        <ContentCard>
          <p className="py-6 text-center text-sm text-[#374151]">
            {view === 'UPCOMING' ? 'No upcoming lessons. The office will schedule your next lesson.' : 'Nothing here yet.'}
          </p>
        </ContentCard>
      )}
      <div className="space-y-4">
        {data?.data.map((l) => (
          <ContentCard key={l.id}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-base font-semibold">{formatDate(l.startAt)}</p>
                  <StatusBadge label={LESSON_STATUS[l.status].label} tone={LESSON_STATUS[l.status].tone} />
                  <StatusBadge label={LESSON_TYPE_LABEL[l.lessonType]} tone="slate" />
                </div>
                <ul className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  <li className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-[#374151]" />{formatTime(l.startAt)}–{formatTime(l.endAt)} ({l.durationMinutes} min)</li>
                  <li className="flex items-center gap-1.5"><UserRound className="h-4 w-4 text-[#374151]" />{l.instructorName}</li>
                  <li className="flex items-center gap-1.5"><Car className="h-4 w-4 text-[#374151]" />{l.vehicleRegistration} · {l.vehicleModel}</li>
                  {l.courseName && <li className="text-[#374151]">{l.courseName}</li>}
                </ul>
                {l.cancellationReason && <p className="text-xs text-[#374151]">Reason: {l.cancellationReason}</p>}
                {l.record && (
                  <div className="rounded-xl bg-[#FFF7E6] p-3 text-sm">
                    <p className="flex items-center gap-1.5 font-medium"><MessageSquareText className="h-4 w-4" /> Instructor feedback</p>
                    {l.record.topics && <p className="mt-1 text-xs text-[#374151]">Covered: {l.record.topics}</p>}
                    {l.record.remarks && <p className="mt-1">{l.record.remarks}</p>}
                    {l.record.progressNotes && <p className="mt-1 text-xs">Next focus: {l.record.progressNotes}</p>}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {SKILLS.filter((s) => l.record?.skillScores?.[s.key as keyof SkillScores]).map((s) => (
                        <StatusBadge key={s.key} label={`${s.label}: ${l.record?.skillScores[s.key as keyof SkillScores]}/5`} tone="sky" />
                      ))}
                    </div>
                  </div>
                )}
                {l.status === 'COMPLETED' && !l.record && <p className="text-xs text-[#374151]">Your instructor hasn't added notes for this lesson yet.</p>}
              </div>
              <div className="flex shrink-0 gap-2">
                {l.status === 'SCHEDULED' && <Button size="sm" variant="secondary" onClick={() => setCancelling(l)}>Cancel lesson</Button>}
                {l.status === 'COMPLETED' && l.record && !l.learnerFeedback && (
                  <Button size="sm" icon={<Star className="h-3.5 w-3.5" />} onClick={() => setRating(l)}>Rate lesson</Button>
                )}
                {l.learnerFeedback && <StatusBadge label={`You rated ${l.learnerFeedback.rating}/5`} tone="emerald" />}
              </div>
            </div>
          </ContentCard>
        ))}
      </div>
      {data && <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />}

      <ConfirmDialog
        isOpen={Boolean(cancelling)}
        title="Cancel this lesson?"
        tone="danger"
        confirmLabel="Cancel lesson"
        loading={busy}
        onConfirm={cancel}
        onClose={() => setCancelling(null)}
        message={cancelling && <p>{formatDate(cancelling.startAt)} at {formatTime(cancelling.startAt)} with {cancelling.instructorName}. Cancelling within 24 hours of the start is recorded as a late cancellation.</p>}
      />
      <RateLessonModal lesson={rating} onClose={() => setRating(null)} onDone={() => { success('Thanks for rating your lesson.'); setRating(null); reload(); }} />
    </div>
  );
}

function RateLessonModal({ lesson, onClose, onDone }: { lesson: Lesson | null; onClose: () => void; onDone: () => void }) {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    if (!lesson || !stars) return setError('Choose a rating from 1 to 5.');
    setBusy(true);
    try {
      await api.post(`/lessons/${lesson.id}/feedback`, { rating: stars, comment: comment || undefined });
      setStars(0);
      setComment('');
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal isOpen={Boolean(lesson)} title="Rate your lesson" subtitle={lesson ? `${formatDate(lesson.startAt)} with ${lesson.instructorName}` : undefined} onClose={onClose} maxWidthClass="max-w-md">
      <div className="space-y-4">
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        <div role="radiogroup" aria-label="Rating" className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setStars(n)} className="cursor-pointer">
              <Star className={`h-8 w-8 ${n <= stars ? 'fill-[#B46A72] text-[#B46A72]' : 'text-[#A9B7C6]'}`} />
            </button>
          ))}
        </div>
        <TextAreaField label="Comment (optional)" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} hint="Your instructor sees your rating and comment without your name in their performance view." />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={busy}>Submit rating</Button>
        </div>
      </div>
    </Modal>
  );
}
