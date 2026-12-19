import { useMemo } from 'react';
import DataTable from '../../components/common/DataTable';
import type { TableColumn } from '../../components/common/DataTable';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import type { BadgeTone } from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import {
  getBookingsForLearner,
  getLearnerByUserId,
} from '../../data/csvQueries';
import type { JoinedLearnerBooking } from '../../data/csvQueries';
import type { CsvBookingStatus } from '../../types/csv';

const STATUS_TONE: Record<CsvBookingStatus, BadgeTone> = {
  SCHEDULED: 'teal',
  COMPLETED: 'emerald',
  CANCELLED_EARLY: 'amber',
  CANCELLED_LATE: 'rose',
};

export default function LearnerBookings() {
  const { user } = useAuth();
  const learner = user ? getLearnerByUserId(user.id) : null;

  const bookings = useMemo(
    () => (learner ? getBookingsForLearner(learner.id) : []),
    [learner]
  );

  if (!learner) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6">
        <EmptyState title="Learner profile not found" />
      </div>
    );
  }

  const upcoming = bookings.filter((b) => b.booking.status === 'SCHEDULED');
  const history = bookings.filter((b) => b.booking.status !== 'SCHEDULED');

  const columns: TableColumn<JoinedLearnerBooking>[] = [
    {
      key: 'datetime',
      header: 'Date & Time',
      render: (item) => (
        <div>
          <p className="font-medium text-[#2D3A47]">{item.date}</p>
          <p className="text-xs text-[#374151]">
            {item.startTime} – {item.endTime}
          </p>
        </div>
      ),
    },
    {
      key: 'instructor',
      header: 'Instructor',
      render: (item) => (
        <span className="text-sm font-medium text-[#2D3A47]">
          {item.instructorUser?.name || 'Assigned Instructor'}
        </span>
      ),
    },
    {
      key: 'vehicle',
      header: 'Vehicle',
      render: (item) =>
        item.vehicle ? (
          <div>
            <p className="text-xs font-medium text-[#2D3A47]">
              {item.vehicle.model}
            </p>
            <p className="text-[11px] text-[#374151]">
              {item.vehicle.registration_number} · {item.vehicle.vehicle_type}
            </p>
          </div>
        ) : (
          <span className="text-xs text-[#374151]">Not assigned</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => (
        <StatusBadge
          label={item.booking.status}
          tone={STATUS_TONE[item.booking.status]}
          dot
        />
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="My Bookings"
        description="Your upcoming driving lessons and past booking history."
      />

      <section className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-[#374151]">
          Upcoming Bookings ({upcoming.length})
        </h3>
        <DataTable
          columns={columns}
          data={upcoming}
          keyExtractor={(item) => item.booking.id}
          emptyTitle="No upcoming bookings"
          emptyDescription="You have no scheduled lessons at this time."
        />
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-[#374151]">
          Booking History ({history.length})
        </h3>
        <DataTable
          columns={columns}
          data={history}
          keyExtractor={(item) => item.booking.id}
          emptyTitle="No past bookings"
          emptyDescription="Completed or cancelled bookings will appear here."
        />
      </section>
    </div>
  );
}
