import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Layers,
  Star,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import Modal from '../common/Modal';
import {
  TRAINING_DAYS,
  TRAINING_TIME_PERIODS,
  loadLearnerPrefsMap,
} from '../../data/learnerPreferencesStore';
import { MOCK_COURSES } from '../../data/mockAdminData';
import type {
  LearnerAccountStatus,
  LearnerDocument,
  LearnerLicenceStatus,
  LearnerPaymentStatus,
  LearnerRecord,
  LearnerTrainingPreferences,
  TrainingDay,
  TrainingTimePeriod,
} from '../../types/admin';

export interface LearnerFormSubmitValues {
  name: string;
  email: string;
  phone: string;
  address: string;
  emergencyContactName: string;
  emergencyContactRelation: string;
  emergencyContactPhone: string;
  courseName: string;
  enrolledDate: string;
  lessonsCompleted: number;
  totalLessons: number;
  accountStatus: LearnerAccountStatus;
  totalFee: number;
  amountPaid: number;
  paymentStatus: LearnerPaymentStatus;
  licenceStatus: LearnerLicenceStatus;
  licenceNumber: string;
  testDate: string;
  documents: LearnerDocument[];
  trainingPreferences: LearnerTrainingPreferences;
}

interface LearnerFormModalProps {
  isOpen: boolean;
  editingLearner: LearnerRecord | null;
  existingLearners: LearnerRecord[];
  onClose: () => void;
  onSubmit: (values: LearnerFormSubmitValues) => void;
}

const DEFAULT_DOCS: LearnerDocument[] = [
  { name: 'Government Photo ID', verified: false },
  { name: 'Learner Permit Copy', verified: false },
  { name: 'Medical Vision Form', verified: false },
];

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

function buildInitialValues(
  editingLearner: LearnerRecord | null
): LearnerFormSubmitValues {
  if (editingLearner) {
    const storedPrefs = loadLearnerPrefsMap()[editingLearner.id];
    const prefs = editingLearner.trainingPreferences ||
      storedPrefs || {
        preferredDays: ['Monday', 'Wednesday', 'Friday'],
        preferredTimePeriods: ['Morning'],
        lessonsPerWeek: 3,
      };
    return {
      name: editingLearner.name,
      email: editingLearner.email,
      phone: normalizePhone(editingLearner.phone).slice(-10),
      address: editingLearner.address,
      emergencyContactName: editingLearner.emergencyContact.name,
      emergencyContactRelation: editingLearner.emergencyContact.relation,
      emergencyContactPhone: normalizePhone(
        editingLearner.emergencyContact.phone
      ).slice(-10),
      courseName: editingLearner.courseName,
      enrolledDate: editingLearner.enrolledDate,
      lessonsCompleted: editingLearner.lessonsCompleted,
      totalLessons: editingLearner.totalLessons,
      accountStatus: editingLearner.accountStatus,
      totalFee: editingLearner.totalFee,
      amountPaid: editingLearner.amountPaid,
      paymentStatus: editingLearner.paymentStatus,
      licenceStatus: editingLearner.licenceStatus,
      licenceNumber: editingLearner.licenceNumber,
      testDate: editingLearner.testDate,
      documents: editingLearner.documents.map((d) => ({ ...d })),
      trainingPreferences: {
        preferredDays: [...prefs.preferredDays],
        preferredTimePeriods: [...prefs.preferredTimePeriods],
        lessonsPerWeek: prefs.lessonsPerWeek,
      },
    };
  }

  const defaultCourse = MOCK_COURSES[0];
  return {
    name: '',
    email: '',
    phone: '',
    address: '',
    emergencyContactName: '',
    emergencyContactRelation: '',
    emergencyContactPhone: '',
    courseName: defaultCourse.title,
    enrolledDate: new Date().toISOString().slice(0, 10),
    lessonsCompleted: 0,
    totalLessons: defaultCourse.lessonPackageCount,
    accountStatus: 'Active',
    totalFee: defaultCourse.fee,
    amountPaid: 0,
    paymentStatus: 'Pending',
    licenceStatus: 'Not Applied',
    licenceNumber: '',
    testDate: '',
    documents: DEFAULT_DOCS.map((d) => ({ ...d })),
    trainingPreferences: {
      preferredDays: ['Monday', 'Wednesday'],
      preferredTimePeriods: ['Morning'],
      lessonsPerWeek: 2,
    },
  };
}

export default function LearnerFormModal({
  isOpen,
  editingLearner,
  existingLearners,
  onClose,
  onSubmit,
}: LearnerFormModalProps) {
  const [form, setForm] = useState<LearnerFormSubmitValues>(() =>
    buildInitialValues(editingLearner)
  );
  const [transmissionPref, setTransmissionPref] = useState<string>('Manual');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  useEffect(() => {
    if (!isOpen) return;
    const init = buildInitialValues(editingLearner);
    setForm(init);
    setTransmissionPref(
      init.courseName === 'Two-Wheeler' ? 'N/A (Scooter)' : 'Manual'
    );
    setErrors({});
    setStep(1);
  }, [isOpen, editingLearner]);

  const validateStep = (targetStep: 1 | 2 | 3): boolean => {
    const next: Record<string, string> = {};
    if (targetStep === 1) {
      const emailTrimmed = form.email.trim().toLowerCase();
      const phoneDigits = normalizePhone(form.phone);

      if (!form.name.trim()) {
        next.name = 'Full name is required.';
      }
      if (!emailTrimmed) {
        next.email = 'Email address is required.';
      } else if (
        !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(emailTrimmed)
      ) {
        next.email =
          'Enter a valid email address (e.g. name@example.com).';
      } else {
        const duplicateEmail = existingLearners.some(
          (l) =>
            l.id !== editingLearner?.id &&
            l.email.trim().toLowerCase() === emailTrimmed
        );
        if (duplicateEmail) {
          next.email = 'A learner with this email address already exists.';
        }
      }

      if (!form.phone.trim()) {
        next.phone = 'Phone number is required.';
      } else if (!/^\d{10}$/.test(phoneDigits)) {
        next.phone = 'Enter a valid 10-digit phone number (e.g. 9876543210).';
      } else {
        const duplicatePhone = existingLearners.some(
          (l) =>
            l.id !== editingLearner?.id &&
            normalizePhone(l.phone).slice(-10) === phoneDigits
        );
        if (duplicatePhone) {
          next.phone = 'A learner with this phone number already exists.';
        }
      }

      if (form.emergencyContactPhone.trim()) {
        const emDigits = normalizePhone(form.emergencyContactPhone);
        if (!/^\d{10}$/.test(emDigits)) {
          next.emergencyContactPhone =
            'Enter a valid 10-digit emergency phone number.';
        }
      }
    }

    if (targetStep === 2) {
      if (!form.courseName) {
        next.courseName = 'Course selection is required.';
      }
      if (!form.enrolledDate) {
        next.enrolledDate = 'Preferred start date is required.';
      }
    }

    if (targetStep === 3) {
      if (form.trainingPreferences.preferredDays.length === 0) {
        next.preferredDays = 'Select at least one preferred training day.';
      }
      if (form.trainingPreferences.preferredTimePeriods.length === 0) {
        next.preferredTimePeriods =
          'Select at least one preferred training time period.';
      }
      if (
        form.trainingPreferences.lessonsPerWeek < 1 ||
        form.trainingPreferences.lessonsPerWeek > 5
      ) {
        next.lessonsPerWeek = 'Select between 1 and 5 lessons per week.';
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const validate = (): boolean => {
    if (!validateStep(1)) {
      setStep(1);
      return false;
    }
    if (!validateStep(2)) {
      setStep(2);
      return false;
    }
    if (!validateStep(3)) {
      setStep(3);
      return false;
    }
    return true;
  };

  const togglePreferredDay = (day: TrainingDay) => {
    setForm((prev) => {
      const exists = prev.trainingPreferences.preferredDays.includes(day);
      const nextDays = exists
        ? prev.trainingPreferences.preferredDays.filter((d) => d !== day)
        : [...prev.trainingPreferences.preferredDays, day];
      return {
        ...prev,
        trainingPreferences: {
          ...prev.trainingPreferences,
          preferredDays: nextDays,
        },
      };
    });
  };

  const selectPreferredPeriod = (period: TrainingTimePeriod) => {
    setForm((prev) => ({
      ...prev,
      trainingPreferences: {
        ...prev.trainingPreferences,
        preferredTimePeriods: [period],
      },
    }));
    setErrors((prev) => ({ ...prev, preferredTimePeriods: '' }));
  };

  const handleCourseChange = (courseTitle: string) => {
    const matched = MOCK_COURSES.find((c) => c.title === courseTitle);
    setForm((prev) => ({
      ...prev,
      courseName: courseTitle,
      totalLessons: matched ? matched.lessonPackageCount : prev.totalLessons,
      totalFee: matched ? matched.fee : prev.totalFee,
    }));
    setTransmissionPref(
      courseTitle === 'Two-Wheeler' ? 'N/A (Scooter)' : 'Manual'
    );
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({
      ...form,
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      emergencyContactName: form.emergencyContactName.trim(),
      emergencyContactRelation: form.emergencyContactRelation.trim(),
      emergencyContactPhone: form.emergencyContactPhone.trim(),
      licenceNumber: form.licenceNumber.trim(),
      testDate: form.testDate.trim(),
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      title={editingLearner ? `Edit ${editingLearner.name}` : 'Add New Learner'}
      subtitle={
        editingLearner
          ? `${editingLearner.id} · Update learner details`
          : 'Register a new learner. Licence details are optional at registration.'
      }
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Horizontal 4-Step Progress Indicator (Matching Image 3) */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#2D3A47]/10 bg-[#FFF7E6]/60 px-4 py-3">
          {[
            { num: 1 as const, label: 'Personal Details' },
            { num: 2 as const, label: 'Course Details' },
            { num: 3 as const, label: 'Training Preferences' },
            { num: 4 as const, label: 'Review & Save' },
          ].map((s, idx) => {
            const isCompleted = step > s.num;
            const isActive = step === s.num;
            return (
              <div key={s.num} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (s.num < step) setStep(s.num);
                  }}
                  className={`flex items-center gap-2 text-xs font-semibold transition-colors ${
                    isCompleted ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                      isCompleted
                        ? 'bg-[#A8B58A] text-white'
                        : isActive
                        ? 'bg-[#B46A72] text-white'
                        : 'border border-[#2D3A47]/20 bg-white text-[#2D3A47]/70'
                    }`}
                  >
                    {isCompleted ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : s.num}
                  </span>
                  <span
                    className={
                      isActive
                        ? 'text-[#B46A72] font-bold'
                        : isCompleted
                        ? 'text-[#2D3A47]'
                        : 'text-[#2D3A47]/70'
                    }
                  >
                    {s.label}
                  </span>
                </button>
                {idx < 3 && (
                  <span className="hidden h-px w-6 bg-[#2D3A47]/15 sm:inline-block" />
                )}
              </div>
            );
          })}
        </div>

        <div className={step === 1 ? 'space-y-5' : 'hidden'}>
        {/* 1. Personal Details */}
        <section className="space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#B46A72]">
            1. Personal Details
          </h4>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#2D3A47]">
                Full Name *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
              {errors.name && (
                <p className="mt-1 text-xs text-rose-600">{errors.name}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2D3A47]">
                Email Address *
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, email: e.target.value }));
                  setErrors((prev) => ({ ...prev, email: '' }));
                }}
                placeholder="name@example.com"
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600">{errors.email}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2D3A47]">
                Phone Number *
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={form.phone}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/\D/g, '').slice(0, 10);
                  setForm((prev) => ({ ...prev, phone: cleaned }));
                  setErrors((prev) => ({ ...prev, phone: '' }));
                }}
                placeholder="9876543210"
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
              {errors.phone && (
                <p className="mt-1 text-xs text-rose-600">{errors.phone}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2D3A47]">
                Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, address: e.target.value }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* 2. Emergency Contact */}
        <section className="space-y-3 border-t border-slate-100 pt-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#B46A72]">
            2. Emergency Contact
          </h4>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#2D3A47]">
                Contact Name
              </label>
              <input
                type="text"
                value={form.emergencyContactName}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    emergencyContactName: e.target.value,
                  }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2D3A47]">
                Relationship
              </label>
              <input
                type="text"
                placeholder="e.g. Parent, Spouse"
                value={form.emergencyContactRelation}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    emergencyContactRelation: e.target.value,
                  }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2D3A47]">
                Contact Phone
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={form.emergencyContactPhone}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/\D/g, '').slice(0, 10);
                  setForm((prev) => ({
                    ...prev,
                    emergencyContactPhone: cleaned,
                  }));
                  setErrors((prev) => ({ ...prev, emergencyContactPhone: '' }));
                }}
                placeholder="9876543210"
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
              {errors.emergencyContactPhone && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.emergencyContactPhone}
                </p>
              )}
            </div>
          </div>
        </section>

        </div>

        <div className={step === 2 ? 'space-y-4' : 'hidden'}>
          {(() => {
            const matchedCourse = MOCK_COURSES.find(
              (c) => c.title === form.courseName
            );
            const courseType =
              form.courseName === 'Two-Wheeler' ? 'Two-Wheeler' : 'Car';
            const courseDuration = matchedCourse
              ? `${matchedCourse.durationWeeks} week(s)`
              : '4 week(s)';

            return (
              <section className="space-y-3 border-t border-slate-100 pt-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#B46A72]">
                  Course Details
                </h4>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#2D3A47]">
                      Select Course *
                    </label>
                    <select
                      required
                      value={form.courseName}
                      onChange={(e) => handleCourseChange(e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                    >
                      {MOCK_COURSES.map((c) => (
                        <option key={c.id} value={c.title}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#2D3A47]">
                      Course Type *
                    </label>
                    <input
                      readOnly
                      value={courseType}
                      className="mt-1 block w-full rounded-lg border border-slate-200 bg-[#FFF7E6]/60 px-3 py-2 text-sm text-[#2D3A47]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#2D3A47]">
                      Transmission Preference *
                    </label>
                    <select
                      required
                      value={transmissionPref}
                      onChange={(e) => setTransmissionPref(e.target.value)}
                      className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                    >
                      {courseType === 'Two-Wheeler' ? (
                        <option value="N/A (Scooter)">N/A (Scooter)</option>
                      ) : (
                        <>
                          <option value="Manual">Manual</option>
                          <option value="Automatic">Automatic</option>
                        </>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#2D3A47]">
                      Course Fee *
                    </label>
                    <input
                      readOnly
                      value={`₹${form.totalFee.toLocaleString('en-IN')}`}
                      className="mt-1 block w-full rounded-lg border border-slate-200 bg-[#FFF7E6]/60 px-3 py-2 text-sm font-semibold text-[#2D3A47]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#2D3A47]">
                      Course Duration *
                    </label>
                    <input
                      readOnly
                      value={courseDuration}
                      className="mt-1 block w-full rounded-lg border border-slate-200 bg-[#FFF7E6]/60 px-3 py-2 text-sm text-[#2D3A47]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#2D3A47]">
                      Number of Lessons *
                    </label>
                    <input
                      readOnly
                      value={`${form.totalLessons} lessons`}
                      className="mt-1 block w-full rounded-lg border border-slate-200 bg-[#FFF7E6]/60 px-3 py-2 text-sm text-[#2D3A47]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#2D3A47]">
                      Preferred Start Date *
                    </label>
                    <input
                      required
                      type="date"
                      value={form.enrolledDate}
                      onChange={(e) => {
                        setForm((prev) => ({
                          ...prev,
                          enrolledDate: e.target.value,
                        }));
                        setErrors((prev) => ({ ...prev, enrolledDate: '' }));
                      }}
                      className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                    />
                    {errors.enrolledDate && (
                      <p className="mt-1 text-xs text-rose-600">
                        {errors.enrolledDate}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#2D3A47]">
                      Enrolment Status *
                    </label>
                    <select
                      required
                      value={form.accountStatus}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          accountStatus: e.target.value as LearnerAccountStatus,
                        }))
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Pending</option>
                    </select>
                  </div>
                </div>
              </section>
            );
          })()}
        </div>

        {/* STEP 3: Training Preferences (Matching Image 3) */}
        {step === 3 && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-5">
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold text-[#2D3A47]">
                  <Calendar className="h-4 w-4 text-[#B46A72]" />
                  Training Preferences
                </h3>
                <p className="text-xs text-[#2D3A47]/75">
                  Help us plan suitable lesson schedules for the learner.
                </p>
              </div>

              <div>
                <h4 className="text-xs font-bold text-[#2D3A47] mb-2">
                  Preferred Training Days <span className="text-[#B46A72]">*</span>
                </h4>
                <div className="flex flex-wrap gap-2">
                  {TRAINING_DAYS.map((day) => {
                    const selected =
                      form.trainingPreferences.preferredDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => togglePreferredDay(day)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#A8B58A] bg-[#A8B58A]/25 text-[#2D3A47]'
                            : 'border-[#2D3A47]/15 bg-white text-[#2D3A47] hover:bg-[#FFF7E6]'
                        }`}
                      >
                        <span>{day.slice(0, 3)}</span>
                        {selected && (
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#A8B58A] text-white">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {errors.preferredDays && (
                  <p className="mt-1 text-xs font-semibold text-rose-600">
                    {errors.preferredDays}
                  </p>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold text-[#2D3A47] mb-2">
                  Preferred Training Time <span className="text-[#B46A72]">*</span>{' '}
                  <span className="font-normal text-[#2D3A47]/65">
                    (Select one)
                  </span>
                </h4>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {TRAINING_TIME_PERIODS.map((tp) => {
                    const selected =
                      form.trainingPreferences.preferredTimePeriods[0] ===
                      tp.key;
                    const Icon =
                      tp.key === 'Morning'
                        ? Sunrise
                        : tp.key === 'Afternoon'
                        ? Sun
                        : Sunset;
                    return (
                      <button
                        key={tp.key}
                        type="button"
                        onClick={() => selectPreferredPeriod(tp.key)}
                        className={`relative rounded-xl border p-3 text-center transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#A8B58A] bg-[#A8B58A]/20 text-[#2D3A47]'
                            : 'border-[#2D3A47]/15 bg-white text-[#2D3A47] hover:bg-[#FFF7E6]'
                        }`}
                      >
                        {selected && (
                          <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#A8B58A] text-white">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                        <Icon className="mx-auto mb-1 h-4 w-4 text-[#B46A72]" />
                        <div className="text-sm font-bold">{tp.label}</div>
                        <div className="text-[11px] text-[#2D3A47]/75">
                          {tp.range}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {errors.preferredTimePeriods && (
                  <p className="mt-1 text-xs font-semibold text-rose-600">
                    {errors.preferredTimePeriods}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47] mb-1.5">
                  Preferred Lessons Per Week{' '}
                  <span className="text-[#B46A72]">*</span>
                </label>
                <select
                  required
                  value={form.trainingPreferences.lessonsPerWeek}
                  onChange={(e) => {
                    setForm((prev) => ({
                      ...prev,
                      trainingPreferences: {
                        ...prev.trainingPreferences,
                        lessonsPerWeek: Number(e.target.value),
                      },
                    }));
                    setErrors((prev) => ({ ...prev, lessonsPerWeek: '' }));
                  }}
                  className="block w-full rounded-xl border border-[#2D3A47]/15 bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
                >
                  {[1, 2, 3, 4, 5].map((num) => (
                    <option key={num} value={num}>
                      {num} {num === 1 ? 'lesson' : 'lessons'} per week
                    </option>
                  ))}
                </select>
                {errors.lessonsPerWeek && (
                  <p className="mt-1 text-xs font-semibold text-rose-600">
                    {errors.lessonsPerWeek}
                  </p>
                )}
              </div>
            </div>

            <div className="lg:col-span-4">
              <div className="rounded-2xl border border-[#B46A72]/25 bg-[#F7C8D3]/30 p-4 text-xs text-[#2D3A47] space-y-3">
                <div className="flex items-center gap-2 font-bold text-sm text-[#2D3A47]">
                  <Star className="h-4 w-4 text-[#B46A72]" />
                  <span>Preference Summary</span>
                </div>
                <div className="flex items-start gap-2">
                  <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B46A72]" />
                  <div>
                    <strong>Days:</strong>{' '}
                    {form.trainingPreferences.preferredDays
                      .map((d) => d.slice(0, 3))
                      .join(', ') || 'None'}
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B46A72]" />
                  <div>
                    <strong>Time:</strong>{' '}
                    {form.trainingPreferences.preferredTimePeriods[0] || 'None'}
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B46A72]" />
                  <div>
                    <strong>Frequency:</strong>{' '}
                    {form.trainingPreferences.lessonsPerWeek} lessons / week
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Review & Save */}
        {step === 4 && (
          <div className="space-y-3 text-xs text-[#2D3A47]">
            <div className="rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-4 space-y-1">
              <div className="font-bold uppercase text-[#B46A72]">
                Personal &amp; Course Summary
              </div>
              <div>
                <strong>Learner:</strong> {form.name} ({form.email} ·{' '}
                {form.phone})
              </div>
              <div>
                <strong>Enrolled Course:</strong> {form.courseName} (
                {form.totalLessons} lessons · ₹{form.totalFee})
              </div>
              <div>
                <strong>Payment Status:</strong> {form.paymentStatus} (Paid: ₹
                {form.amountPaid})
              </div>
            </div>

            <div className="rounded-xl border border-[#2D3A47]/12 bg-white p-4 space-y-1">
              <div className="font-bold uppercase text-[#B46A72]">
                Training Preferences
              </div>
              <div>
                <strong>Preferred Days:</strong>{' '}
                {form.trainingPreferences.preferredDays.join(', ')}
              </div>
              <div>
                <strong>Preferred Time:</strong>{' '}
                {form.trainingPreferences.preferredTimePeriods.join(', ')}
              </div>
              <div>
                <strong>Lessons / Week:</strong>{' '}
                {form.trainingPreferences.lessonsPerWeek}
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-[#2D3A47] hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-[#2D3A47] hover:bg-slate-50 cursor-pointer"
              >
                Back
              </button>
            )}
            {step < 4 ? (
              <button
                type="button"
                onClick={() => {
                  if (step === 1 && !validateStep(1)) return;
                  if (step === 2 && !validateStep(2)) return;
                  if (step === 3 && !validateStep(3)) return;
                  setStep((s) => ((s + 1) as 1 | 2 | 3 | 4));
                }}
                className="rounded-lg bg-[#B46A72] px-4 py-2 text-sm font-medium text-white hover:bg-[#9C565E] cursor-pointer"
              >
                {step === 3 ? 'Next: Review & Save →' : 'Next →'}
              </button>
            ) : (
              <button
                type="submit"
                className="rounded-lg bg-[#B46A72] px-4 py-2 text-sm font-medium text-white hover:bg-[#9C565E] cursor-pointer"
              >
                {editingLearner ? 'Save Changes' : 'Save Learner'}
              </button>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
