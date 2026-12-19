import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Copy, UserPlus } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import type { TableColumn } from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatusBadge from '../components/common/StatusBadge';
import { Button, ErrorState, FILTER_SELECT_CLASS, LoadingState, Notice, Pagination, SelectField, TextField, useFlash } from '../components/common/ui';
import { useAuth } from '../context/AuthContext';
import { useApi, useDebounced } from '../hooks/useApi';
import { ApiError, api, errorMessage } from '../lib/api';
import { formatCurrency } from '../lib/format';
import type { Instructor } from '../types/api';

export default function Instructors() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const [editing, setEditing] = useState<Instructor | 'new' | null>(null);
  const [created, setCreated] = useState<Instructor | null>(null);
  const { flash, success } = useFlash();
  const { data, loading, error, reload } = useApi(() => api.getPaged<Instructor>('/instructors', { search: q, status, page, pageSize: 25 }), [q, status, page]);

  const columns: TableColumn<Instructor>[] = [
    { key: 'name', header: 'Instructor', render: (i) => <div><p className="font-medium">{i.name}</p><p className="text-xs text-[#374151]">{i.email} · {i.phone}</p></div> },
    { key: 'qual', header: 'Qualified for', render: (i) => <div className="flex gap-1">{i.qualifications.map((q2) => <StatusBadge key={q2} label={q2 === 'LMV' ? 'Car (LMV)' : 'Two-wheeler (MCWG)'} tone="sky" />)}</div> },
    { key: 'exp', header: 'Experience', render: (i) => (i.experienceYears !== null ? `${i.experienceYears} yrs` : '—') },
    { key: 'learners', header: 'Learners', render: (i) => <span className="tabular-nums">{i.primaryLearners} primary · {i.taughtLearners} taught</span> },
    { key: 'lessons', header: 'Lessons', render: (i) => <span className="tabular-nums">{i.upcomingLessons} upcoming · {i.completedLessons} done</span> },
    ...(isAdmin ? [{ key: 'salary', header: 'Salary', render: (i: Instructor) => (i.monthlySalary != null ? formatCurrency(i.monthlySalary) : '—') }] : []),
    { key: 'status', header: 'Status', render: (i) => <div className="flex flex-col gap-1"><StatusBadge label={i.status === 'ACTIVE' ? 'Active' : 'On leave'} tone={i.status === 'ACTIVE' ? 'emerald' : 'amber'} dot />{!i.isActive && <StatusBadge label="Account disabled" tone="slate" />}</div> },
    ...(isAdmin ? [{ key: 'edit', header: '', render: (i: Instructor) => <Button size="sm" variant="secondary" onClick={() => setEditing(i)}>Edit</Button> }] : []),
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5" data-tour="page-instructors">
      <PageHeader
        title="Instructors"
        description="Instructor profiles, qualifications and availability. Qualifications decide which vehicles an instructor can be booked on."
        actions={isAdmin && <Button icon={<UserPlus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add instructor</Button>}
      />
      {flash}
      {created?.temporaryPassword && (
        <Notice tone="warning" onClose={() => setCreated(null)}>
          {created.name} can sign in with {created.email} and temporary password <code className="rounded bg-white px-1">{created.temporaryPassword}</code>{' '}
          <button type="button" className="inline-flex items-center gap-1 text-xs underline cursor-pointer" onClick={() => navigator.clipboard?.writeText(created.temporaryPassword || '')}><Copy className="h-3 w-3" />Copy</button>. It is shown only once.
        </Notice>
      )}
      <SearchFilterBar
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search instructors"
        filters={
          <select aria-label="Status" className={FILTER_SELECT_CLASS} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_LEAVE">On leave</option>
          </select>
        }
      />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data ? <LoadingState /> : data && (
        <>
          <DataTable columns={columns} data={data.data} keyExtractor={(i) => i.id} emptyTitle="No instructors found" />
          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
        </>
      )}
      <InstructorFormModal
        instructor={editing}
        onClose={() => setEditing(null)}
        onSaved={(i, isNew) => {
          setEditing(null);
          if (isNew) setCreated(i);
          success(isNew ? `${i.name} added.` : 'Instructor updated.');
          reload();
        }}
      />
    </div>
  );
}

function InstructorFormModal({ instructor, onClose, onSaved }: { instructor: Instructor | 'new' | null; onClose: () => void; onSaved: (i: Instructor, isNew: boolean) => void }) {
  const isNew = instructor === 'new';
  const existing = instructor && instructor !== 'new' ? instructor : null;
  const [v, setV] = useState({ name: '', email: '', phone: '', gender: '', lmv: true, mcwg: false, status: 'ACTIVE', isActive: true, experienceYears: '', weeklyWorkingHours: '', monthlySalary: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setErrors({});
    setError('');
    if (existing) {
      setV({
        name: existing.name, email: existing.email, phone: existing.phone, gender: existing.gender || '',
        lmv: existing.qualifications.includes('LMV'), mcwg: existing.qualifications.includes('MCWG'),
        status: existing.status, isActive: existing.isActive,
        experienceYears: existing.experienceYears?.toString() || '', weeklyWorkingHours: existing.weeklyWorkingHours?.toString() || '',
        monthlySalary: existing.monthlySalary?.toString() || '', password: '',
      });
    } else {
      setV({ name: '', email: '', phone: '', gender: '', lmv: true, mcwg: false, status: 'ACTIVE', isActive: true, experienceYears: '', weeklyWorkingHours: '', monthlySalary: '', password: '' });
    }
  }, [instructor]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const qualification = [v.lmv && 'LMV', v.mcwg && 'MCWG'].filter(Boolean).join(',');
    if (!qualification) return setErrors({ qualification: 'Select at least one qualification.' });
    setSaving(true);
    setError('');
    setErrors({});
    const body: Record<string, unknown> = {
      name: v.name, email: v.email, phone: v.phone, gender: v.gender || null, qualification,
      experienceYears: v.experienceYears === '' ? null : Number(v.experienceYears),
      weeklyWorkingHours: v.weeklyWorkingHours === '' ? null : Number(v.weeklyWorkingHours),
      monthlySalary: v.monthlySalary === '' ? null : Number(v.monthlySalary),
    };
    if (!isNew) Object.assign(body, { status: v.status, isActive: v.isActive });
    if (isNew && v.password) body.password = v.password;
    try {
      const res = isNew ? await api.post<Instructor>('/instructors', body) : await api.patch<Instructor>(`/instructors/${existing!.id}`, body);
      onSaved(res.data, isNew);
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors());
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));
  return (
    <Modal isOpen={Boolean(instructor)} title={isNew ? 'Add instructor' : `Edit ${existing?.name}`} onClose={onClose} maxWidthClass="max-w-2xl">
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="Full name" required value={v.name} onChange={set('name')} error={errors.name} />
          <TextField label="Email" type="email" required value={v.email} onChange={set('email')} error={errors.email} />
          <TextField label="Phone" required value={v.phone} onChange={set('phone')} error={errors.phone} />
          <SelectField label="Gender" value={v.gender} onChange={set('gender')}>
            <option value="">Prefer not to say</option>
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
          </SelectField>
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-medium">Qualifications <span className="text-rose-700">*</span></legend>
            <div className="mt-1.5 flex gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={v.lmv} onChange={(e) => setV((p) => ({ ...p, lmv: e.target.checked }))} /> Car (LMV)</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={v.mcwg} onChange={(e) => setV((p) => ({ ...p, mcwg: e.target.checked }))} /> Two-wheeler (MCWG)</label>
            </div>
            {errors.qualification && <p className="mt-1 text-xs text-rose-700">{errors.qualification}</p>}
          </fieldset>
          <TextField label="Experience (years)" type="number" min={0} value={v.experienceYears} onChange={set('experienceYears')} error={errors.experienceYears} />
          <TextField label="Weekly working hours" type="number" min={1} max={80} value={v.weeklyWorkingHours} onChange={set('weeklyWorkingHours')} error={errors.weeklyWorkingHours} />
          <TextField label="Monthly salary (₹)" type="number" min={0} value={v.monthlySalary} onChange={set('monthlySalary')} error={errors.monthlySalary} />
          {!isNew && (
            <SelectField label="Availability" value={v.status} onChange={set('status')} hint="Instructors on leave cannot be booked for new lessons.">
              <option value="ACTIVE">Active</option>
              <option value="ON_LEAVE">On leave</option>
            </SelectField>
          )}
          {!isNew && (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" checked={v.isActive} onChange={(e) => setV((p) => ({ ...p, isActive: e.target.checked }))} /> Account can sign in
            </label>
          )}
          {isNew && <TextField label="Initial password" type="password" value={v.password} onChange={set('password')} error={errors.password} hint="Blank = generate a temporary password." autoComplete="new-password" />}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>{isNew ? 'Add instructor' : 'Save changes'}</Button>
        </div>
      </form>
    </Modal>
  );
}
