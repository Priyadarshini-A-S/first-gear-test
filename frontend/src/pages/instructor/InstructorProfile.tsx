import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { getInstructorByUserId, getUserById } from '../../data/csvQueries';

export default function InstructorProfile() {
  const { user } = useAuth();
  const instructor = user ? getInstructorByUserId(user.id) : null;
  const csvUser = user ? getUserById(user.id) : null;

  if (!instructor) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6">
        <EmptyState title="Instructor profile not found" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="My Profile"
        description="Your instructor profile details from linked user and instructor records."
      />

      <div className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-lg font-semibold text-[#2D3A47]">
              {csvUser?.name || user?.name}
            </h3>
            <p className="text-xs text-[#374151]">
              Instructor ID: {instructor.id}
            </p>
          </div>
          <StatusBadge
            label={instructor.status}
            tone={instructor.status === 'ACTIVE' ? 'emerald' : 'slate'}
            dot
          />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-[#374151]">Email</p>
            <p className="mt-0.5 text-sm font-medium text-[#2D3A47]">
              {csvUser?.email || user?.email}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#374151]">Phone</p>
            <p className="mt-0.5 text-sm font-medium text-[#2D3A47]">
              {csvUser?.phone || user?.phone || '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#374151]">Gender</p>
            <p className="mt-0.5 text-sm font-medium text-[#2D3A47]">
              {instructor.gender}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#374151]">Qualification</p>
            <p className="mt-0.5 text-sm font-medium text-[#2D3A47]">
              {instructor.qualification}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
