import { useMemo, useState } from 'react';
import { Eye } from 'lucide-react';
import DataTable from '../../components/common/DataTable';
import type { TableColumn } from '../../components/common/DataTable';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import SearchFilterBar from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import type { BadgeTone } from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import {
  getBookingsForInstructor,
  getInstructorByUserId,
  readStoredLessonRecords,
} from '../../data/csvQueries';
import type { JoinedInstructorBooking } from '../../data/csvQueries';
import type { CsvBookingStatus } from '../../types/csv';

const STATUS_TONE: Record<CsvBookingStatus, BadgeTone> = {
  SCHEDULED: 'teal',
  COMPLETED: 'emerald',
  CANCELLED_EARLY: 'amber',
  CANCELLED_LATE: 'rose',
};

export default function InstructorBookings() {
  const { user } = useAuth();
  const instructor = user ? getInstructorByUserId(user.id) : null;

  const bookings = useMemo(
    () => (instructor ? getBookingsForInstructor(instructor.id) : []),
    [instructor]
  );
  const lessonRecords = useMemo(() => readStoredLessonRecords(), []);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<JoinedInstructorBooking | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((item) => {
      const learnerName = item.learnerUser?.name.toLowerCase() || '';
      const vehicleStr =
        `${item.vehicle?.model || ''} ${item.vehicle?.registration_number || ''}`.toLowerCase();
      const matchesSearch =
        !q ||
        learnerName.includes(q) ||
        vehicleStr.includes(q) ||
        item.booking.id.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'all' || item.booking.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [bookings, search, statusFilter]);

  if (!instructor) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6">
        <EmptyState title="Instructor profile not found" />
      </div>
    );
  }

  const linkedRecord = selected
    ? lessonRecords.find((r) => r.booking_id === selected.booking.id) ?? null
    : null;

  const columns: TableColumn<JoinedInstructorBooking>[] = [
    {
      key: 'date',
      header: 'Date & Time',
      render: (item) => (
        <div>
          <p className="font-medium text-[#111827]">{item.date}</p>
          <p className="text-xs text-slate-500">
            {item.startTime} – {item.endTime}
          </p>
        </div>
      ),
    },
    {
      key: 'learner',
      header: 'Learner',
      render: (item) => (
        <div>
          <p className="font-medium text-[#111827]">
            {item.learnerUser?.name || 'Unknown'}
          </p>
          <p className="text-xs text-slate-500">
            {item.learnerUser?.phone || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'vehicle',
      header: 'Vehicle',
      render: (item) =>
        item.vehicle ? (
          <div>
            <p className="text-xs font-medium text-[#111827]">
              {item.vehicle.model}
            </p>
            <p className="text-[11px] text-slate-400">
              {item.vehicle.registration_number} · {item.vehicle.vehicle_type}
            </p>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Not assigned</span>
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
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      render: (item) => (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setSelected(item)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Details</span>
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="My Bookings"
        description="Bookings assigned to your instructor profile."
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by learner, vehicle, or booking ID..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by booking status"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#F97316] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="SCHEDULED">SCHEDULED</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="CANCELLED_EARLY">CANCELLED_EARLY</option>
            <option value="CANCELLED_LATE">CANCELLED_LATE</option>
          </select>
        }
      />

      <DataTable
        columns={columns}
        data={filtered}
        keyExtractor={(item) => item.booking.id}
        emptyTitle="No bookings match your filters"
      />

      <Modal
        isOpen={Boolean(selected)}
        title="Booking Details"
        subtitle={selected ? `Booking ID: ${selected.booking.id}` : undefined}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 rounded-xl bg-[#F4F2EF] p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-slate-400">Date &amp; Time</p>
                <p className="text-sm font-medium text-[#111827]">
                  {selected.date} · {selected.startTime} – {selected.endTime}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Status</p>
                <div className="mt-1">
                  <StatusBadge
                    label={selected.booking.status}
                    tone={STATUS_TONE[selected.booking.status]}
                  />
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-400">Learner</p>
                <p className="text-sm font-medium text-[#111827]">
                  {selected.learnerUser?.name || 'Unknown'}
                </p>
                <p className="text-xs text-slate-500">
                  {selected.learnerUser?.phone || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Vehicle</p>
                <p className="text-sm font-medium text-[#111827]">
                  {selected.vehicle
                    ? `${selected.vehicle.model} (${selected.vehicle.registration_number})`
                    : 'Not assigned'}
                </p>
                {selected.vehicle && (
                  <p className="text-xs text-slate-500">
                    Type: {selected.vehicle.vehicle_type}
                  </p>
                )}
              </div>
            </div>

            {linkedRecord && (
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#F97316]">
                  Linked Lesson Record
                </p>
                <p className="mt-2 text-sm font-medium text-[#111827]">
                  Topics: {linkedRecord.topics}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Remarks: {linkedRecord.remarks || '—'} · Rating:{' '}
                  {linkedRecord.rating}/5
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
