import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';
import { Button, ErrorState, HelpTip, KeyValue, LoadingState, Notice, ProgressBar, SelectField, TextField } from '../common/ui';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import { ApiError, api, errorMessage } from '../../lib/api';
import { BALANCE_STATUS, ENROLLMENT_STATUS, LICENCE_STATUS, formatCurrency, formatDate, formatDateTime } from '../../lib/format';
import type { Course, Learner, LicenceStatus } from '../../types/api';

interface Props {
  learnerId: string | null;
  onClose: () => void;
  onChanged: () => void;
}

type Tab = 'overview' | 'edit' | 'enroll';

export default function LearnerProfileModal({ learnerId, onClose, onChanged }: Props) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { data: learner, loading, error, reload, setData } = useApi(
    () => (learnerId ? api.get<Learner>(`/learners/${learnerId}`) : Promise.resolve(null)),
    [learnerId]
  );
  const [tab, setTab] = useState<Tab>('overview');
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTab('overview');
    setMessage(null);
  }, [learnerId]);

  const run = async (fn: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await fn();
      setMessage({ tone: 'success', text: success });
      onChanged();
      reload();
    } catch (err) {
      setMessage({ tone: 'error', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const updateLicence = (status: LicenceStatus) =>
    run(() => api.patch(`/learners/${learnerId}/licence-status`, { licenceStatus: status }), `Licence status set to ${LICENCE_STATUS[status].label}.`);

  const toggleActive = () =>
    learner &&
    run(
      () => api.patch(`/learners/${learnerId}`, { isActive: !learner.isActive }),
      learner.isActive ? 'Account deactivated. The learner has been signed out.' : 'Account reactivated.'
    );

  return (
    <Modal isOpen={Boolean(learnerId)} title={learner?.name || 'Learner'} subtitle={learner?.email} onClose={onClose} maxWidthClass="max-w-3xl">
      {loading && !learner && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {learner && (
        <div className="space-y-5">
          <div role="tablist" aria-label="Learner sections" className="flex gap-1 border-b border-slate-100">
            {(['overview', 'edit', 'enroll'] as Tab[]).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium cursor-pointer ${tab === t ? 'border-[#B46A72] text-[#2D3A47]' : 'border-transparent text-[#374151] hover:text-[#2D3A47]'}`}
              >
                {t === 'overview' ? 'Overview' : t === 'edit' ? 'Edit details' : 'Enroll in course'}
              </button>
            ))}
          </div>

          {message && <Notice tone={message.tone}>{message.text}</Notice>}

          {tab === 'overview' && (
            <div className="space-y-5">
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <KeyValue label="Phone" value={learner.phone} />
                <KeyValue label="Date of birth" value={formatDate(learner.dob)} />
                <KeyValue label="Primary instructor" value={learner.primaryInstructorName || 'Not assigned'} />
                <KeyValue label="Address" value={learner.address} />
                <KeyValue label="Guardian" value={learner.guardianName ? `${learner.guardianName} (${learner.guardianPhone || '—'})` : '—'} />
                <KeyValue label="Next lesson" value={learner.nextLessonAt ? formatDateTime(learner.nextLessonAt) : 'None'} />
              </dl>

              <div className="rounded-xl border border-[#E4DCCB] p-4" data-tour="licence-status-control">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-1 text-sm font-semibold">
                      Licence application status
                      <HelpTip text="A simple status the learner can see: Not Applied, Applied, Approved or Rejected. It also feeds licence statistics in FirstGear Intelligence." />
                    </p>
                    <p className="text-xs text-[#374151]">
                      {learner.licenceStatusUpdatedAt ? `Last updated ${formatDateTime(learner.licenceStatusUpdatedAt)}` : 'Never updated'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={LICENCE_STATUS[learner.licenceStatus].label} tone={LICENCE_STATUS[learner.licenceStatus].tone} dot />
                    <select
                      aria-label="Change licence status"
                      value={learner.licenceStatus}
                      disabled={busy}
                      onChange={(e) => updateLicence(e.target.value as LicenceStatus)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                    >
                      {Object.entries(LICENCE_STATUS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-sm font-semibold">Enrollments & balances</h4>
                {learner.enrollments?.length ? (
                  <div className="space-y-3">
                    {learner.enrollments.map((e) => (
                      <div key={e.id} className="rounded-xl border border-[#E4DCCB] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-medium">{e.courseName}</p>
                          <div className="flex gap-2">
                            <StatusBadge label={ENROLLMENT_STATUS[e.status].label} tone={ENROLLMENT_STATUS[e.status].tone} />
                            {e.paymentStatus && <StatusBadge label={BALANCE_STATUS[e.paymentStatus].label} tone={BALANCE_STATUS[e.paymentStatus].tone} />}
                          </div>
                        </div>
                        <div className="mt-3">
                          <ProgressBar value={e.completedLessons} max={e.totalLessons} label={`Lessons completed (${e.scheduledLessons ?? 0} scheduled)`} />
                        </div>
                        <p className="mt-2 text-xs text-[#374151]">
                          Fee {formatCurrency(e.agreedPrice)} · Paid {formatCurrency(e.paid)} · <strong>Balance {formatCurrency(e.balance)}</strong> · Enrolled {formatDate(e.enrolledAt)}
                        </p>
                        <EnrollmentStatusControl enrollmentId={e.id} status={e.status} disabled={busy} onRun={run} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[#374151]">No enrollments yet. Use “Enroll in course”.</p>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
                <Button variant={learner.isActive ? 'secondary' : 'primary'} onClick={toggleActive} loading={busy}>
                  {learner.isActive ? 'Deactivate account' : 'Reactivate account'}
                </Button>
              </div>
            </div>
          )}

          {tab === 'edit' && (
            <LearnerEditForm
              learner={learner}
              onSaved={(updated) => {
                setData(updated);
                setMessage({ tone: 'success', text: 'Learner details saved.' });
                setTab('overview');
                onChanged();
              }}
            />
          )}

          {tab === 'enroll' && (
            <EnrollForm
              learnerId={learner.id}
              canSetPrice={isAdmin}
              onDone={() => {
                setMessage({ tone: 'success', text: 'Learner enrolled. You can now schedule lessons and record payments.' });
                setTab('overview');
                reload();
                onChanged();
              }}
            />
          )}
        </div>
      )}
    </Modal>
  );
}

function EnrollmentStatusControl({ enrollmentId, status, disabled, onRun }: { enrollmentId: string; status: string; disabled: boolean; onRun: (fn: () => Promise<unknown>, msg: string) => void }) {
  return (
    <div className="mt-3 flex items-center gap-2 text-xs">
      <label htmlFor={`enr-${enrollmentId}`} className="text-[#374151]">
        Enrollment status
      </label>
      <select
        id={`enr-${enrollmentId}`}
        value={status}
        disabled={disabled}
        onChange={(e) => onRun(() => api.patch(`/enrollments/${enrollmentId}`, { status: e.target.value }), 'Enrollment updated.')}
        className="rounded-lg border border-slate-200 bg-white px-2 py-1"
      >
        <option value="ACTIVE">Active</option>
        <option value="PAUSED">Paused</option>
        <option value="COMPLETED">Completed</option>
      </select>
    </div>
  );
}

function LearnerEditForm({ learner, onSaved }: { learner: Learner; onSaved: (l: Learner) => void }) {
  const [values, setValues] = useState({
    name: learner.name,
    email: learner.email || '',
    phone: learner.phone,
    dob: learner.dob || '',
    address: learner.address || '',
    guardianName: learner.guardianName || '',
    guardianPhone: learner.guardianPhone || '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof values) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setFormError('');
    try {
      const res = await api.patch<Learner>(`/learners/${learner.id}`, values);
      onSaved(res.data);
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors());
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {formError && <Notice tone="error">{formError}</Notice>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Full name" required value={values.name} onChange={set('name')} error={errors.name} />
        <TextField label="Email" type="email" required value={values.email} onChange={set('email')} error={errors.email} />
        <TextField label="Phone" required value={values.phone} onChange={set('phone')} error={errors.phone} />
        <TextField label="Date of birth" type="date" required value={values.dob} onChange={set('dob')} error={errors.dob} />
        <div className="sm:col-span-2">
          <TextField label="Address" required value={values.address} onChange={set('address')} error={errors.address} />
        </div>
        <TextField label="Guardian name" value={values.guardianName} onChange={set('guardianName')} error={errors.guardianName} />
        <TextField label="Guardian phone" value={values.guardianPhone} onChange={set('guardianPhone')} error={errors.guardianPhone} />
      </div>
      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          Save changes
        </Button>
      </div>
    </form>
  );
}

function EnrollForm({ learnerId, canSetPrice, onDone }: { learnerId: string; canSetPrice: boolean; onDone: () => void }) {
  const { data: courses } = useApi(() => api.get<Course[]>('/courses'), []);
  const [courseId, setCourseId] = useState('');
  const [price, setPrice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const course = courses?.find((c) => c.id === courseId);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId) {
      setError('Select a course.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.post('/enrollments', { learnerId, courseId, ...(canSetPrice && price ? { agreedPrice: Number(price) } : {}) });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Notice tone="error">{error}</Notice>}
      <SelectField label="Course" required value={courseId} onChange={(e) => setCourseId(e.target.value)}>
        <option value="">Select a course…</option>
        {courses?.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name} — {formatCurrency(c.price)} · {c.totalLessons} lessons
          </option>
        ))}
      </SelectField>
      {canSetPrice && (
        <TextField
          label="Agreed fee (optional)"
          type="number"
          min={0}
          step="0.01"
          placeholder={course ? String(course.price) : ''}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          hint="Leave blank to use the course price. Only Admins can agree a different fee."
        />
      )}
      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          Enroll learner
        </Button>
      </div>
    </form>
  );
}
