import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import Modal from '../common/Modal';
import { Button, HelpTip, Notice, SelectField, TextAreaField, TextField } from '../common/ui';
import { useApi, useDebounced } from '../../hooks/useApi';
import { ApiError, api, errorMessage } from '../../lib/api';
import { LESSON_TYPE_LABEL } from '../../lib/format';
import type { Instructor, Learner, Lesson, LessonType, Vehicle } from '../../types/api';

interface Props {
  isOpen: boolean;
  lesson?: Lesson | null; // when set: reschedule / reassign
  onClose: () => void;
  onSaved: (lesson: Lesson) => void;
}

interface Conflict {
  lessonId: string;
  resources: string[];
  message: string;
}

function addMinutes(date: string, time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number);
  const total = h * 60 + m + minutes;
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${date}T${hh}:${mm}`;
}

export default function ScheduleLessonModal({ isOpen, lesson, onClose, onSaved }: Props) {
  const editing = Boolean(lesson);
  const [learnerQuery, setLearnerQuery] = useState('');
  const debouncedQuery = useDebounced(learnerQuery);
  const [learnerId, setLearnerId] = useState('');
  const [enrollmentId, setEnrollmentId] = useState('');
  const [instructorId, setInstructorId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('09:00');
  const [duration, setDuration] = useState(60);
  const [lessonType, setLessonType] = useState<LessonType>('PRACTICAL');
  const [notes, setNotes] = useState('');
  const [conflicts, setConflicts] = useState<Conflict[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setConflicts(null);
    if (lesson) {
      setLearnerId(lesson.learnerId);
      setEnrollmentId(lesson.enrollmentId || '');
      setInstructorId(lesson.instructorId);
      setVehicleId(lesson.vehicleId);
      setDate(lesson.startAt.slice(0, 10));
      setTime(lesson.startAt.slice(11, 16));
      setDuration(lesson.durationMinutes);
      setLessonType(lesson.lessonType);
      setNotes(lesson.notes || '');
    } else {
      setLearnerId('');
      setEnrollmentId('');
      setInstructorId('');
      setVehicleId('');
      setDate('');
      setTime('09:00');
      setDuration(60);
      setLessonType('PRACTICAL');
      setNotes('');
      setLearnerQuery('');
    }
  }, [isOpen, lesson]);

  const learners = useApi(
    () => (isOpen && !editing ? api.getPaged<Learner>('/learners', { search: debouncedQuery, status: 'active', pageSize: 25 }).then((r) => r.data) : Promise.resolve([])),
    [isOpen, editing, debouncedQuery]
  );
  const learnerDetail = useApi(() => (learnerId ? api.get<Learner>(`/learners/${learnerId}`) : Promise.resolve(null)), [learnerId]);
  const instructors = useApi(() => (isOpen ? api.getPaged<Instructor>('/instructors', { activeOnly: true, pageSize: 200 }).then((r) => r.data) : Promise.resolve([])), [isOpen]);
  const vehicles = useApi(() => (isOpen ? api.getPaged<Vehicle>('/vehicles', { status: 'IN_SERVICE', pageSize: 200 }).then((r) => r.data) : Promise.resolve([])), [isOpen]);

  const activeEnrollments = useMemo(() => (learnerDetail.data?.enrollments || []).filter((e) => e.status === 'ACTIVE'), [learnerDetail.data]);
  const enrollment = activeEnrollments.find((e) => e.id === enrollmentId) || null;
  const vehicleType = enrollment?.vehicleType || (editing ? lesson?.vehicleType : undefined);
  const neededQual = vehicleType === 'TWO_WHEELER' ? 'MCWG' : vehicleType === 'CAR' ? 'LMV' : null;

  // Pick the learner's single active enrollment and its lesson duration automatically.
  useEffect(() => {
    if (editing || !learnerDetail.data) return;
    if (activeEnrollments.length === 1) {
      setEnrollmentId(activeEnrollments[0].id);
      if (activeEnrollments[0].lessonDuration) setDuration(activeEnrollments[0].lessonDuration);
    } else if (!activeEnrollments.find((e) => e.id === enrollmentId)) {
      setEnrollmentId('');
    }
    if (learnerDetail.data.primaryInstructorId && !instructorId) setInstructorId(learnerDetail.data.primaryInstructorId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [learnerDetail.data]);

  const eligibleInstructors = (instructors.data || []).filter((i) => i.status === 'ACTIVE' && (!neededQual || i.qualifications.includes(neededQual)));
  const eligibleVehicles = (vehicles.data || []).filter((v) => !vehicleType || v.vehicleType === vehicleType);

  const startAt = date && time ? `${date}T${time}` : '';
  const endAt = date && time ? addMinutes(date, time, Number(duration) || 0) : '';

  // Live conflict check as the slot is chosen.
  useEffect(() => {
    if (!isOpen || !learnerId || !instructorId || !vehicleId || !startAt) {
      setConflicts(null);
      return undefined;
    }
    const t = setTimeout(async () => {
      setChecking(true);
      try {
        const res = await api.post<{ available: boolean; conflicts: Conflict[] }>('/lessons/check-conflicts', {
          learnerId,
          instructorId,
          vehicleId,
          startAt,
          endAt,
          excludeLessonId: lesson?.id || null,
        });
        setConflicts(res.data.conflicts);
      } catch {
        setConflicts(null);
      } finally {
        setChecking(false);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [isOpen, learnerId, instructorId, vehicleId, startAt, endAt, lesson?.id]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!learnerId || !instructorId || !vehicleId || !date || !time) {
      setError('Choose the learner, instructor, vehicle, date and start time.');
      return;
    }
    setSaving(true);
    try {
      const res = editing
        ? await api.patch<Lesson>(`/lessons/${lesson!.id}`, { instructorId, vehicleId, startAt, endAt, lessonType, notes })
        : await api.post<Lesson>('/lessons', { learnerId, enrollmentId: enrollmentId || undefined, instructorId, vehicleId, startAt, endAt, lessonType, notes: notes || undefined });
      onSaved(res.data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && Array.isArray(err.details)) setConflicts(err.details as unknown as Conflict[]);
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} title={editing ? 'Reschedule lesson' : 'Schedule a lesson'} subtitle={editing ? `${lesson?.learnerName} · ${lesson?.courseName || ''}` : 'Conflicts are checked on the server before saving.'} onClose={onClose} maxWidthClass="max-w-2xl">
      <form onSubmit={submit} noValidate className="space-y-4" data-tour="schedule-form">
        {error && <Notice tone="error">{error}</Notice>}

        {!editing && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label="Find learner" placeholder="Type a name, email or phone" value={learnerQuery} onChange={(e) => setLearnerQuery(e.target.value)} />
            <SelectField label="Learner" required value={learnerId} onChange={(e) => { setLearnerId(e.target.value); setEnrollmentId(''); setInstructorId(''); setVehicleId(''); }}>
              <option value="">{learners.loading ? 'Searching…' : 'Select learner'}</option>
              {(learners.data || []).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} — {l.courseNames || 'not enrolled'}
                </option>
              ))}
            </SelectField>
          </div>
        )}

        {!editing && learnerId && (
          activeEnrollments.length === 0 ? (
            <Notice tone="warning">This learner has no active enrollment. Enrol them in a course from the Learners page first.</Notice>
          ) : (
            <SelectField label="Course" required value={enrollmentId} onChange={(e) => {
              setEnrollmentId(e.target.value);
              const en = activeEnrollments.find((x) => x.id === e.target.value);
              if (en?.lessonDuration) setDuration(en.lessonDuration);
              setVehicleId('');
            }} help="The lesson counts towards this course. Vehicles and instructors are filtered to match it.">
              <option value="">Select course</option>
              {activeEnrollments.map((en) => (
                <option key={en.id} value={en.id}>
                  {en.courseName} — {en.completedLessons + (en.scheduledLessons || 0)}/{en.totalLessons} used
                </option>
              ))}
            </SelectField>
          )
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField label="Instructor" required value={instructorId} onChange={(e) => setInstructorId(e.target.value)} hint={neededQual ? `Showing instructors qualified for ${neededQual}.` : undefined}>
            <option value="">Select instructor</option>
            {eligibleInstructors.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} ({i.qualifications.join(', ')})
              </option>
            ))}
          </SelectField>
          <SelectField label="Vehicle" required value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} hint="Only vehicles in service are listed.">
            <option value="">Select vehicle</option>
            {eligibleVehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.registrationNumber} — {v.model}
              </option>
            ))}
          </SelectField>
          <TextField label="Date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Start time" type="time" required value={time} onChange={(e) => setTime(e.target.value)} step={900} />
            <TextField label="Minutes" type="number" min={15} max={240} step={15} required value={duration} onChange={(e) => setDuration(Number(e.target.value))} />
          </div>
          <SelectField label="Lesson type" value={lessonType} onChange={(e) => setLessonType(e.target.value as LessonType)}>
            {Object.entries(LESSON_TYPE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </SelectField>
          <TextAreaField label="Notes for the instructor" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
        </div>

        <div aria-live="polite" data-tour="conflict-check">
          {checking && <p className="text-xs text-[#374151]">Checking availability…</p>}
          {!checking && conflicts && conflicts.length === 0 && (
            <p className="flex items-center gap-1.5 text-sm text-[#5F7143]">
              <CheckCircle2 className="h-4 w-4" /> Learner, instructor and vehicle are all free for this slot.
            </p>
          )}
          {!checking && conflicts && conflicts.length > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
              <p className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-4 w-4" /> Booking conflict
                <HelpTip text="A learner, instructor or vehicle can only be in one lesson at a time. Pick another time or resource." />
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs">
                {conflicts.map((c) => (
                  <li key={c.lessonId}>{c.message}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving} disabled={Boolean(conflicts && conflicts.length)}>
            {editing ? 'Save changes' : 'Schedule lesson'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
