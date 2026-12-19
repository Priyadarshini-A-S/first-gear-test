import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { BookOpen, Plus } from 'lucide-react';
import ContentCard from '../components/common/ContentCard';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import { Button, ConfirmDialog, ErrorState, LoadingState, Notice, SelectField, TextField, useFlash } from '../components/common/ui';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';
import { ApiError, api, errorMessage } from '../lib/api';
import { formatCurrency } from '../lib/format';
import type { Course } from '../types/api';

export default function Courses() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { data, loading, error, reload } = useApi(() => api.get<Course[]>('/courses'), []);
  const [editing, setEditing] = useState<Course | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Course | null>(null);
  const [busy, setBusy] = useState(false);
  const { flash, success, error: flashError } = useFlash();

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.del(`/courses/${deleting.id}`);
      success('Course deleted.');
      setDeleting(null);
      reload();
    } catch (err) {
      flashError(errorMessage(err));
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5" data-tour="page-courses">
      <PageHeader
        title="Courses"
        description={isAdmin ? 'Course fees, lesson counts and durations. Changes apply to new enrollments; existing ones keep their agreed fee.' : 'Course catalogue and fees.'}
        actions={isAdmin && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add course</Button>}
      />
      {flash}
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data?.map((c) => (
          <ContentCard key={c.id} title={c.name} icon={BookOpen}>
            <div className="space-y-3">
              <p className="text-2xl font-bold tabular-nums">{formatCurrency(c.price)}</p>
              <div className="flex flex-wrap gap-2">
                <StatusBadge label={c.vehicleType === 'CAR' ? 'Car' : 'Two-wheeler'} tone="sky" />
                <StatusBadge label={`${c.totalLessons} lessons`} tone="slate" />
                <StatusBadge label={`${c.lessonDuration} min each`} tone="slate" />
              </div>
              {c.enrollmentCount !== undefined && <p className="text-xs text-[#374151]">{c.activeEnrollments} active of {c.enrollmentCount} enrollments</p>}
              {isAdmin && (
                <div className="flex gap-2 border-t border-slate-100 pt-3">
                  <Button size="sm" variant="secondary" onClick={() => setEditing(c)}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => setDeleting(c)} disabled={Boolean(c.enrollmentCount)} title={c.enrollmentCount ? 'Courses with enrollments cannot be deleted' : undefined}>Delete</Button>
                </div>
              )}
            </div>
          </ContentCard>
        ))}
      </div>
      <CourseForm course={editing} onClose={() => setEditing(null)} onSaved={() => { success('Course saved.'); setEditing(null); reload(); }} />
      <ConfirmDialog isOpen={Boolean(deleting)} title="Delete course" tone="danger" confirmLabel="Delete" loading={busy} onConfirm={remove} onClose={() => setDeleting(null)} message={deleting && <p>Delete “{deleting.name}”? This cannot be undone.</p>} />
    </div>
  );
}

function CourseForm({ course, onClose, onSaved }: { course: Course | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const isNew = course === 'new';
  const [v, setV] = useState({ name: '', price: '', vehicleType: 'CAR', totalLessons: '', lessonDuration: '60' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setErrors({});
    setError('');
    if (course && course !== 'new') setV({ name: course.name, price: String(course.price), vehicleType: course.vehicleType, totalLessons: String(course.totalLessons), lessonDuration: String(course.lessonDuration) });
    else setV({ name: '', price: '', vehicleType: 'CAR', totalLessons: '', lessonDuration: '60' });
  }, [course]);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const body = { name: v.name, price: Number(v.price), vehicleType: v.vehicleType, totalLessons: Number(v.totalLessons), lessonDuration: Number(v.lessonDuration) };
    try {
      if (isNew) await api.post('/courses', body);
      else await api.patch(`/courses/${(course as Course).id}`, body);
      onSaved();
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors());
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal isOpen={Boolean(course)} title={isNew ? 'Add course' : 'Edit course'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        <TextField label="Course name" required value={v.name} onChange={set('name')} error={errors.name} />
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Fee (₹)" type="number" min={0} required value={v.price} onChange={set('price')} error={errors.price} />
          <SelectField label="Vehicle type" value={v.vehicleType} onChange={set('vehicleType')}>
            <option value="CAR">Car</option>
            <option value="TWO_WHEELER">Two-wheeler</option>
          </SelectField>
          <TextField label="Number of lessons" type="number" min={1} required value={v.totalLessons} onChange={set('totalLessons')} error={errors.totalLessons} />
          <TextField label="Lesson length (min)" type="number" min={15} max={240} step={15} required value={v.lessonDuration} onChange={set('lessonDuration')} error={errors.lessonDuration} />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
