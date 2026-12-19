import { useMemo, useState } from 'react';
import DataTable from '../../components/common/DataTable';
import type { TableColumn } from '../../components/common/DataTable';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import SearchFilterBar from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import type { BadgeTone } from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import {
  getInstructorByUserId,
  getLearnersForInstructor,
} from '../../data/csvQueries';
import type { JoinedInstructorLearner } from '../../data/csvQueries';
import type { CsvEnrollmentStatus } from '../../types/csv';

const ENROLLMENT_TONE: Record<CsvEnrollmentStatus, BadgeTone> = {
  ACTIVE: 'teal',
  COMPLETED: 'emerald',
  PAUSED: 'amber',
};

export default function InstructorLearners() {
  const { user } = useAuth();
  const instructor = user ? getInstructorByUserId(user.id) : null;

  const learners = useMemo(
    () => (instructor ? getLearnersForInstructor(instructor.id) : []),
    [instructor]
  );

  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return learners.filter((item) => {
      const name = item.user?.name.toLowerCase() || '';
      const phone = item.user?.phone.toLowerCase() || '';
      const address = item.learner.address.toLowerCase();
      return !q || name.includes(q) || phone.includes(q) || address.includes(q);
    });
  }, [learners, search]);

  if (!instructor) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6">
        <EmptyState title="Instructor profile not found" />
      </div>
    );
  }

  const columns: TableColumn<JoinedInstructorLearner>[] = [
    {
      key: 'learner',
      header: 'Learner',
      render: (item) => (
        <div>
          <p className="font-medium text-[#0F172A]">
            {item.user?.name || 'Unknown'}
          </p>
          <p className="text-xs text-slate-500">
            {item.user?.phone || '—'} · DOB: {item.learner.dob || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'address',
      header: 'Address',
      headerClassName: 'hidden md:table-cell',
      cellClassName: 'hidden md:table-cell text-xs text-slate-600',
      render: (item) => item.learner.address || '—',
    },
    {
      key: 'guardian',
      header: 'Guardian',
      headerClassName: 'hidden lg:table-cell',
      cellClassName: 'hidden lg:table-cell',
      render: (item) =>
        item.learner.guardian_name ? (
          <div>
            <p className="text-xs font-medium text-[#0F172A]">
              {item.learner.guardian_name}
            </p>
            <p className="text-[11px] text-slate-400">
              {item.learner.guardian_phone || '—'}
            </p>
          </div>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'course',
      header: 'Enrolled Course & Progress',
      render: (item) => {
        const primary = item.enrollments[0];
        if (!primary) {
          return <span className="text-xs text-slate-400">No enrollment</span>;
        }
        const { enrollment, course } = primary;
        const pct = Math.round(
          (enrollment.completed_lessons /
            Math.max(enrollment.total_lessons, 1)) *
            100
        );
        return (
          <div className="min-w-[160px]">
            <p className="text-xs font-medium text-[#0F172A]">
              {course?.name || 'Course'}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#0D9488]"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="text-[11px] text-slate-500">
                {enrollment.completed_lessons}/{enrollment.total_lessons}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Enrollment Status',
      render: (item) => {
        const primary = item.enrollments[0];
        return primary ? (
          <StatusBadge
            label={primary.enrollment.status}
            tone={ENROLLMENT_TONE[primary.enrollment.status]}
          />
        ) : (
          <span className="text-xs text-slate-400">—</span>
        );
      },
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="My Learners"
        description="Learners associated with you through assigned bookings."
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search learners by name, phone, or address..."
      />

      <DataTable
        columns={columns}
        data={filtered}
        keyExtractor={(item) => item.learner.id}
        emptyTitle="No learners found"
      />
    </div>
  );
}
