import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { CheckSquare, Square } from 'lucide-react';
import Modal from '../common/Modal';
import { MOCK_COURSES } from '../../data/mockAdminData';
import type {
  LearnerAccountStatus,
  LearnerDocument,
  LearnerLicenceStatus,
  LearnerPaymentStatus,
  LearnerRecord,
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
    return {
      name: editingLearner.name,
      email: editingLearner.email,
      phone: editingLearner.phone,
      address: editingLearner.address,
      emergencyContactName: editingLearner.emergencyContact.name,
      emergencyContactRelation: editingLearner.emergencyContact.relation,
      emergencyContactPhone: editingLearner.emergencyContact.phone,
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
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    setForm(buildInitialValues(editingLearner));
    setErrors({});
  }, [isOpen, editingLearner]);

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    const emailTrimmed = form.email.trim().toLowerCase();
    const phoneDigits = normalizePhone(form.phone);

    if (!form.name.trim()) {
      next.name = 'Full name is required.';
    }

    if (!emailTrimmed) {
      next.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      next.email = 'Enter a valid email address.';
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

    if (!form.phone.trim() || phoneDigits.length < 7) {
      next.phone = 'Valid phone number is required.';
    } else {
      const duplicatePhone = existingLearners.some(
        (l) =>
          l.id !== editingLearner?.id &&
          normalizePhone(l.phone) === phoneDigits
      );
      if (duplicatePhone) {
        next.phone = 'A learner with this phone number already exists.';
      }
    }

    if (form.lessonsCompleted < 0 || form.lessonsCompleted > form.totalLessons) {
      next.lessonsCompleted =
        'Completed lessons must be between 0 and total lessons.';
    }

    if (form.amountPaid < 0) {
      next.amountPaid = 'Amount paid cannot be negative.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleCourseChange = (courseTitle: string) => {
    const matched = MOCK_COURSES.find((c) => c.title === courseTitle);
    setForm((prev) => ({
      ...prev,
      courseName: courseTitle,
      totalLessons: matched ? matched.lessonPackageCount : prev.totalLessons,
      totalFee: matched ? matched.fee : prev.totalFee,
    }));
  };

  const handleAmountPaidChange = (paid: number) => {
    setForm((prev) => {
      const nextStatus: LearnerPaymentStatus =
        paid >= prev.totalFee && prev.totalFee > 0
          ? 'Paid'
          : paid > 0
            ? 'Partial'
            : prev.paymentStatus === 'Overdue'
              ? 'Overdue'
              : 'Pending';
      return {
        ...prev,
        amountPaid: paid,
        paymentStatus: nextStatus,
      };
    });
  };

  const toggleDoc = (docName: string) => {
    setForm((prev) => ({
      ...prev,
      documents: prev.documents.map((d) =>
        d.name === docName ? { ...d, verified: !d.verified } : d
      ),
    }));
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
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* 1. Personal Details */}
        <section className="space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
            1. Personal Details
          </h4>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
                Full Name *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
              {errors.name && (
                <p className="mt-1 text-xs text-rose-600">{errors.name}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
                Email Address *
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, email: e.target.value }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600">{errors.email}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
                Phone Number *
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, phone: e.target.value }))
                }
                placeholder="+1 (555) 000-0000"
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
              {errors.phone && (
                <p className="mt-1 text-xs text-rose-600">{errors.phone}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
                Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, address: e.target.value }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* 2. Emergency Contact */}
        <section className="space-y-3 border-t border-slate-100 pt-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
            2. Emergency Contact
          </h4>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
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
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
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
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
                Contact Phone
              </label>
              <input
                type="tel"
                value={form.emergencyContactPhone}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    emergencyContactPhone: e.target.value,
                  }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* 3. Course Enrolment */}
        <section className="space-y-3 border-t border-slate-100 pt-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
            3. Course Enrolment
          </h4>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
                Enrolled Course
              </label>
              <select
                value={form.courseName}
                onChange={(e) => handleCourseChange(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              >
                {MOCK_COURSES.map((c) => (
                  <option key={c.id} value={c.title}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
                Enrolment Date
              </label>
              <input
                type="date"
                value={form.enrolledDate}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, enrolledDate: e.target.value }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
                Lessons Completed / Total ({form.totalLessons})
              </label>
              <input
                type="number"
                min={0}
                max={form.totalLessons}
                value={form.lessonsCompleted}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    lessonsCompleted: Number(e.target.value),
                  }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
              {errors.lessonsCompleted && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.lessonsCompleted}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
                Account Status
              </label>
              <select
                value={form.accountStatus}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    accountStatus: e.target.value as LearnerAccountStatus,
                  }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
        </section>

        {/* 4. Payment Information */}
        <section className="space-y-3 border-t border-slate-100 pt-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
            4. Payment Information
          </h4>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
                Course Fee ($)
              </label>
              <input
                type="number"
                min={0}
                value={form.totalFee}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    totalFee: Number(e.target.value),
                  }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
                Amount Paid ($)
              </label>
              <input
                type="number"
                min={0}
                value={form.amountPaid}
                onChange={(e) => handleAmountPaidChange(Number(e.target.value))}
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
              {errors.amountPaid && (
                <p className="mt-1 text-xs text-rose-600">{errors.amountPaid}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
                Payment Status
              </label>
              <select
                value={form.paymentStatus}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    paymentStatus: e.target.value as LearnerPaymentStatus,
                  }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              >
                <option value="Paid">Paid</option>
                <option value="Partial">Partial</option>
                <option value="Pending">Pending</option>
                <option value="Overdue">Overdue</option>
              </select>
            </div>
          </div>
        </section>

        {/* 5. Licence Information (optional at registration) */}
        <section className="space-y-3 border-t border-slate-100 pt-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
            5. Licence Information{' '}
            <span className="font-normal normal-case text-slate-400">
              (optional at registration)
            </span>
          </h4>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
                Licence Status
              </label>
              <select
                value={form.licenceStatus}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    licenceStatus: e.target.value as LearnerLicenceStatus,
                  }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              >
                <option value="Not Applied">Not Applied</option>
                <option value="Applied">Applied</option>
                <option value="Test Scheduled">Test Scheduled</option>
                <option value="Passed">Passed</option>
                <option value="Failed">Failed</option>
                <option value="Issued">Issued</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
                Permit / Licence #
              </label>
              <input
                type="text"
                placeholder="Optional"
                value={form.licenceNumber}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, licenceNumber: e.target.value }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0F172A]">
                Scheduled Test Date
              </label>
              <input
                type="date"
                value={form.testDate}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, testDate: e.target.value }))
                }
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* 6. Documents */}
        <section className="space-y-2.5 border-t border-slate-100 pt-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
            6. Documents
          </h4>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {form.documents.map((doc) => (
              <button
                key={doc.name}
                type="button"
                onClick={() => toggleDoc(doc.name)}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-left text-xs font-medium text-[#0F172A] hover:border-[#0D9488]/40 cursor-pointer"
              >
                {doc.verified ? (
                  <CheckSquare className="h-4 w-4 shrink-0 text-[#0D9488]" />
                ) : (
                  <Square className="h-4 w-4 shrink-0 text-slate-400" />
                )}
                <span>{doc.name}</span>
              </button>
            ))}
          </div>
        </section>

        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[#0D9488] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F766E] cursor-pointer"
          >
            {editingLearner ? 'Save Changes' : 'Add Learner'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
