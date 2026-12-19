import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { getLearnerByUserId, getUserById } from '../../data/csvQueries';

export default function LearnerProfile() {
  const { user } = useAuth();
  const learner = user ? getLearnerByUserId(user.id) : null;
  const csvUser = user ? getUserById(user.id) : null;

  if (!learner) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6">
        <EmptyState title="Learner profile not found" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="My Profile"
        description="Your personal and guardian details from linked user and learner records."
      />

      <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-lg font-semibold text-[#0F172A]">
              {csvUser?.name || user?.name}
            </h3>
            <p className="text-xs text-slate-400">Learner ID: {learner.id}</p>
          </div>
          <StatusBadge label="Learner" tone="emerald" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-slate-400">Email</p>
            <p className="mt-0.5 text-sm font-medium text-[#0F172A]">
              {csvUser?.email || user?.email}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Phone</p>
            <p className="mt-0.5 text-sm font-medium text-[#0F172A]">
              {csvUser?.phone || user?.phone || '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Date of Birth</p>
            <p className="mt-0.5 text-sm font-medium text-[#0F172A]">
              {learner.dob || '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Address</p>
            <p className="mt-0.5 text-sm font-medium text-[#0F172A]">
              {learner.address || '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Guardian Name</p>
            <p className="mt-0.5 text-sm font-medium text-[#0F172A]">
              {learner.guardian_name || '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Guardian Phone</p>
            <p className="mt-0.5 text-sm font-medium text-[#0F172A]">
              {learner.guardian_phone || '—'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
