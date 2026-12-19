import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus } from 'lucide-react';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import SearchFilterBar from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import {
  getBookingsForInstructor,
  getInstructorByUserId,
  readStoredLessonRecords,
  saveStoredLessonRecords,
} from '../../data/csvQueries';
import type { CsvLessonRecord, CsvSkillScores } from '../../types/csv';

export default function InstructorLessonRecords() {
  const { user } = useAuth();
  const instructor = user ? getInstructorByUserId(user.id) : null;

  const [allRecords, setAllRecords] = useState<CsvLessonRecord[]>(() =>
    readStoredLessonRecords()
  );
  const [search, setSearch] = useState('');

  // Create form modal & confirmation state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [confirmPending, setConfirmPending] = useState(false);
  const [bookingId, setBookingId] = useState('');
  const [topics, setTopics] = useState('');
  const [remarks, setRemarks] = useState('');
  const [rating, setRating] = useState(4);
  const [skillScores, setSkillScores] = useState<CsvSkillScores>({
    vehicle_control: 4,
    steering: 4,
    road_awareness: 4,
    parking: 3,
  });

  const instructorBookings = useMemo(
    () => (instructor ? getBookingsForInstructor(instructor.id) : []),
    [instructor]
  );

  const bookingMap = useMemo(
    () => new Map(instructorBookings.map((b) => [b.booking.id, b])),
    [instructorBookings]
  );

  const myRecords = useMemo(() => {
    if (!instructor) return [];
    const q = search.trim().toLowerCase();
    return allRecords
      .filter((r) => r.instructor_id === instructor.id)
      .filter((r) => {
        if (!q) return true;
        const booking = bookingMap.get(r.booking_id);
        const learnerName = booking?.learnerUser?.name.toLowerCase() || '';
        return (
          r.topics.toLowerCase().includes(q) ||
          r.remarks.toLowerCase().includes(q) ||
          learnerName.includes(q) ||
          r.booking_id.toLowerCase().includes(q)
        );
      });
  }, [allRecords, instructor, search, bookingMap]);

  const eligibleBookings = useMemo(() => {
    const recordedBookingIds = new Set(myRecords.map((r) => r.booking_id));
    return instructorBookings.filter(
      (b) =>
        (b.booking.status === 'COMPLETED' ||
          b.booking.status === 'SCHEDULED') &&
        !recordedBookingIds.has(b.booking.id)
    );
  }, [instructorBookings, myRecords]);

  if (!instructor) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6">
        <EmptyState title="Instructor profile not found" />
      </div>
    );
  }

  const openCreateModal = () => {
    setBookingId(eligibleBookings[0]?.booking.id || '');
    setTopics('');
    setRemarks('');
    setRating(4);
    setSkillScores({
      vehicle_control: 4,
      steering: 4,
      road_awareness: 4,
      parking: 3,
    });
    setConfirmPending(false);
    setIsModalOpen(true);
  };

  const handleSaveRecord = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!bookingId || !topics.trim()) return;

    if (!confirmPending) {
      setConfirmPending(true);
      return;
    }

    const newRecord: CsvLessonRecord = {
      id: `lr-${Date.now()}`,
      booking_id: bookingId,
      instructor_id: instructor.id,
      topics: topics.trim(),
      skill_scores: { ...skillScores },
      remarks: remarks.trim(),
      rating,
    };

    const next = [newRecord, ...allRecords];
    setAllRecords(next);
    saveStoredLessonRecords(next);
    setIsModalOpen(false);
    setConfirmPending(false);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Lesson Records"
        description="View and create lesson evaluations for your assigned bookings."
        actions={
          <button
            type="button"
            disabled={eligibleBookings.length === 0}
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Lesson Record</span>
          </button>
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by learner, topics, remarks, or booking ID..."
      />

      {myRecords.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          <EmptyState
            title="No lesson records found"
            description="No lesson records match your search."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {myRecords.map((rec) => {
            const linked = bookingMap.get(rec.booking_id);
            return (
              <div
                key={rec.id}
                className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <p className="font-semibold text-[#111827]">
                      {linked?.learnerUser?.name || 'Learner'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {linked ? `${linked.date} (${linked.startTime})` : '—'} ·{' '}
                      <span className="font-mono text-[11px]">
                        {rec.booking_id.slice(0, 8)}
                      </span>
                    </p>
                  </div>
                  <StatusBadge label={`Rating: ${rec.rating}/5`} tone="teal" />
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-400">Topics</p>
                  <p className="mt-0.5 text-sm text-[#111827]">{rec.topics}</p>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#F4F2EF] p-3 text-xs">
                  <div>
                    <span className="text-slate-500">vehicle_control:</span>{' '}
                    <span className="font-semibold text-[#111827]">
                      {rec.skill_scores.vehicle_control}/5
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">steering:</span>{' '}
                    <span className="font-semibold text-[#111827]">
                      {rec.skill_scores.steering}/5
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">road_awareness:</span>{' '}
                    <span className="font-semibold text-[#111827]">
                      {rec.skill_scores.road_awareness}/5
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">parking:</span>{' '}
                    <span className="font-semibold text-[#111827]">
                      {rec.skill_scores.parking}/5
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-400">Remarks</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {rec.remarks || '—'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        title="Create Lesson Record"
        subtitle="Saved to local mock browser storage for this session."
        onClose={() => {
          setIsModalOpen(false);
          setConfirmPending(false);
        }}
      >
        <form onSubmit={handleSaveRecord} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#111827]">
              Booking
            </label>
            <select
              required
              value={bookingId}
              onChange={(e) => {
                setBookingId(e.target.value);
                setConfirmPending(false);
              }}
              className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#F97316] focus:outline-none"
            >
              {eligibleBookings.map((b) => (
                <option key={b.booking.id} value={b.booking.id}>
                  {b.date} {b.startTime} — {b.learnerUser?.name || 'Learner'} (
                  {b.booking.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#111827]">
              Topics Covered
            </label>
            <input
              required
              type="text"
              placeholder="e.g. Traffic signs; Lane discipline; Reverse parking"
              value={topics}
              onChange={(e) => {
                setTopics(e.target.value);
                setConfirmPending(false);
              }}
              className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#F97316] focus:outline-none"
            />
          </div>

          <div>
            <p className="text-sm font-medium text-[#111827]">
              Skill Scores (1–5)
            </p>
            <div className="mt-2 grid grid-cols-2 gap-3">
              {(
                [
                  'vehicle_control',
                  'steering',
                  'road_awareness',
                  'parking',
                ] as (keyof CsvSkillScores)[]
              ).map((key) => (
                <div key={key}>
                  <label className="block text-xs text-slate-500">{key}</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={skillScores[key]}
                    onChange={(e) =>
                      setSkillScores((prev) => ({
                        ...prev,
                        [key]: Math.min(5, Math.max(1, Number(e.target.value))),
                      }))
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-[#F97316] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#111827]">
                Instructor Remarks
              </label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Work on mirror checks"
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#F97316] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#111827]">
                Session Rating (1–5)
              </label>
              <input
                type="number"
                min={1}
                max={5}
                value={rating}
                onChange={(e) =>
                  setRating(Math.min(5, Math.max(1, Number(e.target.value))))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#F97316] focus:outline-none"
              />
            </div>
          </div>

          {confirmPending && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Confirm saving this lesson record for booking{' '}
              <span className="font-mono">{bookingId.slice(0, 8)}</span>? Click
              Save Lesson Record again to confirm.
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                setIsModalOpen(false);
                setConfirmPending(false);
              }}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#F97316] px-4 py-2 text-sm font-medium text-white hover:bg-[#EA580C] cursor-pointer"
            >
              {confirmPending ? 'Confirm & Save' : 'Save Lesson Record'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
