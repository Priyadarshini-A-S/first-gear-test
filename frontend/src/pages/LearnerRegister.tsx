import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Copy } from 'lucide-react';
import ContentCard from '../components/common/ContentCard';
import PageHeader from '../components/common/PageHeader';
import { Button, Notice, SelectField, TextField } from '../components/common/ui';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';
import { ApiError, api, errorMessage } from '../lib/api';
import { formatCurrency } from '../lib/format';
import type { Course, Instructor, Learner } from '../types/api';

const EMPTY = {
  name: '',
  email: '',
  phone: '',
  dob: '',
  address: '',
  guardianName: '',
  guardianPhone: '',
  courseId: '',
  agreedPrice: '',
  primaryInstructorId: '',
  password: '',
};

export default function LearnerRegister() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const { data: courses } = useApi(() => api.get<Course[]>('/courses'), []);
  const { data: instructors } = useApi(() => api.getPaged<Instructor>('/instructors', { activeOnly: true, pageSize: 200 }).then((r) => r.data), []);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<Learner | null>(null);
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [k]: e.target.value }));

  const course = courses?.find((c) => c.id === values.courseId);
  const eligibleInstructors = (instructors || []).filter(
    (i) => !course || i.qualifications.includes(course.vehicleType === 'CAR' ? 'LMV' : 'MCWG')
  );

  const validate = () => {
    const next: Record<string, string> = {};
    if (values.name.trim().length < 2) next.name = 'Full name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) next.email = 'Enter a valid email address.';
    if (values.phone.replace(/\D/g, '').length < 8) next.phone = 'Enter a valid phone number.';
    if (!values.dob) next.dob = 'Date of birth is required.';
    if (values.address.trim().length < 5) next.address = 'Address is required.';
    if (values.password && (values.password.length < 8 || !/[A-Za-z]/.test(values.password) || !/\d/.test(values.password))) {
      next.password = 'Use at least 8 characters with a letter and a number, or leave blank to generate one.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!validate()) return;
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        name: values.name,
        email: values.email,
        phone: values.phone,
        dob: values.dob,
        address: values.address,
        guardianName: values.guardianName || undefined,
        guardianPhone: values.guardianPhone || undefined,
        courseId: values.courseId || undefined,
        primaryInstructorId: values.primaryInstructorId || undefined,
        password: values.password || undefined,
      };
      if (isAdmin && values.agreedPrice) body.agreedPrice = Number(values.agreedPrice);
      const res = await api.post<Learner>('/learners', body);
      setCreated(res.data);
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors());
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (created) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <ContentCard>
          <div className="space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#5F7143]" />
            <h2 className="text-lg font-semibold">{created.name} is registered</h2>
            <p className="text-sm text-[#374151]">They can sign in with <strong>{created.email}</strong>.</p>
            {created.temporaryPassword && (
              <Notice tone="warning">
                <p>
                  Temporary password: <code className="rounded bg-white px-1.5 py-0.5 font-mono">{created.temporaryPassword}</code>{' '}
                  <button type="button" className="ml-1 inline-flex items-center gap-1 text-xs underline cursor-pointer" onClick={() => navigator.clipboard?.writeText(created.temporaryPassword || '')}>
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </p>
                <p className="mt-1 text-xs">Share it securely. It is shown only once; the learner should change it under My Profile.</p>
              </Notice>
            )}
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="secondary" onClick={() => { setCreated(null); setValues(EMPTY); }}>Register another</Button>
              <Button onClick={() => navigate('/bookings')}>Schedule a lesson</Button>
              <Button variant="secondary" onClick={() => navigate('/payments')}>Record a payment</Button>
            </div>
          </div>
        </ContentCard>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5" data-tour="page-register-learner">
      <PageHeader
        title="Register learner"
        description="Create the learner's account, enrol them in a course and assign an instructor in one step."
        actions={
          <Link to="/learners" className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4DCCB] bg-white px-4 py-2 text-sm font-medium hover:bg-[#FFF7E6]">
            <ArrowLeft className="h-4 w-4" /> Back to learners
          </Link>
        }
      />
      <form onSubmit={submit} noValidate className="space-y-5">
        {formError && <Notice tone="error">{formError}</Notice>}
        <ContentCard title="Personal details">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label="Full name" required value={values.name} onChange={set('name')} error={errors.name} autoComplete="off" />
            <TextField label="Email" type="email" required value={values.email} onChange={set('email')} error={errors.email} autoComplete="off" />
            <TextField label="Phone" required value={values.phone} onChange={set('phone')} error={errors.phone} placeholder="+91…" />
            <TextField label="Date of birth" type="date" required value={values.dob} onChange={set('dob')} error={errors.dob} help="Learners must be at least 16." />
            <div className="sm:col-span-2">
              <TextField label="Address" required value={values.address} onChange={set('address')} error={errors.address} />
            </div>
            <TextField label="Guardian name" value={values.guardianName} onChange={set('guardianName')} error={errors.guardianName} />
            <TextField label="Guardian phone" value={values.guardianPhone} onChange={set('guardianPhone')} error={errors.guardianPhone} />
          </div>
        </ContentCard>

        <ContentCard title="Course & instructor" subtitle="Optional — you can also do this later from the learner's profile">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2" data-tour="register-course">
            <SelectField label="Course" value={values.courseId} onChange={set('courseId')} help="Enrolling sets the course fee the learner owes; payments are recorded against it.">
              <option value="">No course yet</option>
              {courses?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {formatCurrency(c.price)}
                </option>
              ))}
            </SelectField>
            {isAdmin && values.courseId && (
              <TextField label="Agreed fee" type="number" min={0} step="0.01" value={values.agreedPrice} onChange={set('agreedPrice')} placeholder={course ? String(course.price) : ''} hint="Blank = course price." />
            )}
            <SelectField label="Primary instructor" value={values.primaryInstructorId} onChange={set('primaryInstructorId')} hint={course ? 'Only instructors qualified for this course are listed.' : undefined}>
              <option value="">Assign later</option>
              {eligibleInstructors.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.qualifications.join(', ')})
                </option>
              ))}
            </SelectField>
          </div>
        </ContentCard>

        <ContentCard title="Sign-in">
          <TextField
            label="Initial password"
            type="password"
            value={values.password}
            onChange={set('password')}
            error={errors.password}
            autoComplete="new-password"
            hint="Leave blank to generate a temporary password that is shown once after saving."
          />
        </ContentCard>

        <div className="flex justify-end">
          <Button type="submit" loading={saving} data-tour="register-submit">
            Register learner
          </Button>
        </div>
      </form>
    </div>
  );
}
