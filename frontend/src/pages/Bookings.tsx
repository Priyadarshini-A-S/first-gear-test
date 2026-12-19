import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { AlertCircle, CalendarDays, Clock, List, Plus, RefreshCw, XCircle } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import type { TableColumn } from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatusBadge from '../components/common/StatusBadge';
import type { BadgeTone } from '../components/common/StatusBadge';
import {
  checkVehicleBookingEligibility,
  formatVehicleOptionLabel,
  loadFleetDocuments,
  loadFleetMaintenance,
  loadFleetVehicles,
} from '../data/fleetStore';
import { getApprovedInstructorLeaveForDate } from '../data/leaveStore';
import { loadLearnerAssignmentsMap } from '../data/learnerPreferencesStore';
import {
  MOCK_BOOKINGS,
  MOCK_INSTRUCTORS,
  MOCK_LEARNERS,
} from '../data/mockAdminData';
import type { BookingRecord, BookingStatus } from '../types/admin';

const STATUS_TONE: Record<BookingStatus, BadgeTone> = {
  Scheduled: 'teal',
  Completed: 'emerald',
  Rescheduled: 'amber',
  Cancelled: 'rose',
};

export default function Bookings() {
  const [bookings, setBookings] = useState<BookingRecord[]>(MOCK_BOOKINGS);
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Create Booking Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createError, setCreateError] = useState('');
  const fleetVehicles = useMemo(() => loadFleetVehicles(), []);
  const fleetMaintenance = useMemo(() => loadFleetMaintenance(), []);
  const fleetDocuments = useMemo(() => loadFleetDocuments(), []);
  const learnerAssignments = useMemo(() => loadLearnerAssignmentsMap(), []);

  const [createForm, setCreateForm] = useState({
    learnerName: MOCK_LEARNERS[0].name,
    instructorName:
      MOCK_INSTRUCTORS.find((i) => i.status === 'Active')?.name ||
      MOCK_INSTRUCTORS[0].name,
    vehicleLabel: (() => {
      const initialVehicles = loadFleetVehicles();
      const initialMaint = loadFleetMaintenance();
      const initialDocs = loadFleetDocuments();
      const avail =
        initialVehicles.find(
          (v) =>
            checkVehicleBookingEligibility(
              v,
              '2026-12-21',
              initialMaint,
              initialDocs
            ).eligible
        ) || initialVehicles[0];
      return avail ? formatVehicleOptionLabel(avail) : '';
    })(),
    date: '2026-12-21',
    time: '10:00 AM',
    lessonType: 'City Traffic Practice',
  });

  // Reschedule Modal
  const [rescheduling, setRescheduling] = useState<BookingRecord | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleError, setRescheduleError] = useState('');

  const activeInstructors = useMemo(
    () => MOCK_INSTRUCTORS.filter((i) => i.status === 'Active'),
    []
  );
  const availableVehicles = useMemo(
    () =>
      fleetVehicles.filter(
        (v) =>
          v.status !== 'Retired' &&
          v.status !== 'Out of Service' &&
          v.status !== 'Under Maintenance'
      ),
    [fleetVehicles]
  );

  const findBookingConflict = (
    date: string,
    time: string,
    instructorName: string,
    vehicleLabel: string,
    excludeBookingId?: string
  ): string | null => {
    const matchedVehicle = fleetVehicles.find(
      (v) =>
        formatVehicleOptionLabel(v) === vehicleLabel ||
        vehicleLabel.includes(v.registrationNumber)
    );
    if (matchedVehicle) {
      const eligibility = checkVehicleBookingEligibility(
        matchedVehicle,
        date,
        fleetMaintenance,
        fleetDocuments
      );
      if (!eligibility.eligible && eligibility.reason) {
        return eligibility.reason;
      }
    }

    const instructorLeave = getApprovedInstructorLeaveForDate(
      instructorName,
      date
    );
    if (instructorLeave) {
      return `${instructorName} is on approved leave from ${instructorLeave.fromDate} to ${instructorLeave.toDate}.`;
    }

    const matchedLearner = MOCK_LEARNERS.find(
      (l) => l.name === createForm.learnerName
    );
    const matchedInstructor = MOCK_INSTRUCTORS.find(
      (i) => i.name === instructorName
    );
    const instructorCourse = matchedInstructor?.courses?.[0];
    if (
      matchedLearner &&
      instructorCourse &&
      instructorCourse !== matchedLearner.courseName
    ) {
      return `${instructorName} teaches ${instructorCourse}, which does not match ${matchedLearner.name}'s course (${matchedLearner.courseName}).`;
    }

    const timeMatch = time.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (timeMatch) {
      let hour = Number(timeMatch[1]);
      const ampm = (timeMatch[3] || '').toUpperCase();
      if (ampm === 'PM' && hour < 12) hour += 12;
      if (ampm === 'AM' && hour === 12) hour = 0;
      if (hour < 8 || hour >= 17) {
        return `${time} is outside instructor working hours (08:00 AM – 05:00 PM).`;
      }
      if (hour === 12) {
        return '12:00 PM – 01:00 PM is the scheduled instructor lunch break.';
      }
    }
    const normalizedTime = time.trim().toLowerCase();
    const activeConflicts = bookings.filter(
      (b) =>
        b.id !== excludeBookingId &&
        (b.status === 'Scheduled' || b.status === 'Rescheduled') &&
        b.date === date &&
        b.time.trim().toLowerCase() === normalizedTime
    );

    const instructorConflict = activeConflicts.find(
      (b) => b.instructorName === instructorName
    );
    if (instructorConflict) {
      return `${instructorName} is already booked on ${date} at ${time} (${instructorConflict.id}).`;
    }

    const vehicleConflict = activeConflicts.find(
      (b) => b.vehicleLabel === vehicleLabel
    );
    if (vehicleConflict) {
      return `${vehicleLabel} is already assigned on ${date} at ${time} (${vehicleConflict.id}).`;
    }

    return null;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((item) => {
      const matchesSearch =
        !q ||
        item.learnerName.toLowerCase().includes(q) ||
        item.instructorName.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'all' || item.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [bookings, search, statusFilter]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, BookingRecord[]>();
    filtered.forEach((b) => {
      const existing = map.get(b.date) || [];
      existing.push(b);
      map.set(b.date, existing);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const handleCreate = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const conflict = findBookingConflict(
      createForm.date,
      createForm.time,
      createForm.instructorName,
      createForm.vehicleLabel
    );
    if (conflict) {
      setCreateError(conflict);
      return;
    }

    const created: BookingRecord = {
      id: `BKG-${400 + bookings.length + 1}`,
      ...createForm,
      status: 'Scheduled',
    };
    setBookings((prev) => [created, ...prev]);
    setCreateError('');
    setIsCreateOpen(false);
  };

  const openReschedule = (booking: BookingRecord) => {
    setRescheduling(booking);
    setRescheduleDate(booking.date);
    setRescheduleTime(booking.time);
    setRescheduleError('');
  };

  const handleReschedule = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!rescheduling) return;
    const conflict = findBookingConflict(
      rescheduleDate,
      rescheduleTime,
      rescheduling.instructorName,
      rescheduling.vehicleLabel,
      rescheduling.id
    );
    if (conflict) {
      setRescheduleError(conflict);
      return;
    }

    setBookings((prev) =>
      prev.map((item) =>
        item.id === rescheduling.id
          ? {
              ...item,
              date: rescheduleDate,
              time: rescheduleTime,
              status: 'Rescheduled',
            }
          : item
      )
    );
    setRescheduling(null);
    setRescheduleError('');
  };

  const handleCancel = (bookingId: string) => {
    setBookings((prev) =>
      prev.map((item) =>
        item.id === bookingId ? { ...item, status: 'Cancelled' } : item
      )
    );
  };

  const columns: TableColumn<BookingRecord>[] = [
    {
      key: 'datetime',
      header: 'Date & Time',
      render: (item) => (
        <div>
          <p className="font-medium text-[#2D3A47]">{item.date}</p>
          <p className="text-xs text-[#374151]">
            {item.time} · {item.id}
          </p>
        </div>
      ),
    },
    {
      key: 'participants',
      header: 'Learner & Instructor',
      render: (item) => (
        <div>
          <p className="font-medium text-[#2D3A47]">{item.learnerName}</p>
          <p className="text-xs text-[#374151]">
            Instructor: {item.instructorName}
          </p>
        </div>
      ),
    },
    {
      key: 'lesson',
      header: 'Lesson & Vehicle',
      headerClassName: 'hidden md:table-cell',
      cellClassName: 'hidden md:table-cell',
      render: (item) => (
        <div>
          <p className="text-xs font-medium text-[#2D3A47]">
            {item.lessonType}
          </p>
          <p className="text-[11px] text-[#374151]">{item.vehicleLabel}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => (
        <StatusBadge
          label={item.status}
          tone={STATUS_TONE[item.status]}
          dot
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      render: (item) => {
        const isClosed =
          item.status === 'Completed' || item.status === 'Cancelled';
        return (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isClosed}
              onClick={() => openReschedule(item)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reschedule</span>
            </button>
            <button
              type="button"
              disabled={isClosed}
              onClick={() => handleCancel(item.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100/70 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              <XCircle className="h-3.5 w-3.5" />
              <span>Cancel</span>
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Bookings"
        description="Schedule driving lessons, assign vehicles and instructors, and manage booking history."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-[#2D3A47] text-white'
                    : 'text-[#2D3A47] hover:text-[#2D3A47]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  viewMode === 'calendar'
                    ? 'bg-[#2D3A47] text-white'
                    : 'text-[#2D3A47] hover:text-[#2D3A47]'
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                <span>Calendar</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setCreateError('');
                setIsCreateOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#B46A72] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#9C565E] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Create Booking</span>
            </button>
          </>
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by learner, instructor, or booking ID..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by booking status"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
          >
            <option value="all">All Bookings (incl. History)</option>
            <option value="Scheduled">Scheduled</option>
            <option value="Rescheduled">Rescheduled</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        }
      />

      {viewMode === 'list' ? (
        <DataTable
          columns={columns}
          data={filtered}
          keyExtractor={(item) => item.id}
          emptyTitle="No bookings found"
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {groupedByDate.map(([date, items]) => (
            <div
              key={date}
              className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-sm font-semibold text-[#2D3A47]">
                  {date}
                </span>
                <span className="text-xs text-[#374151]">
                  {items.length} {items.length === 1 ? 'session' : 'sessions'}
                </span>
              </div>
              <div className="mt-3 space-y-2.5">
                {items.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-lg border border-slate-100 bg-[#FFF7E6] p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2D3A47]">
                        <Clock className="h-3 w-3 text-[#B46A72]" />
                        {b.time}
                      </span>
                      <StatusBadge
                        label={b.status}
                        tone={STATUS_TONE[b.status]}
                      />
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-[#2D3A47]">
                      {b.learnerName}
                    </p>
                    <p className="text-xs text-[#374151]">
                      {b.lessonType} · {b.instructorName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#374151]">
                      {b.vehicleLabel}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Booking Modal */}
      <Modal
        isOpen={isCreateOpen}
        title="Create Booking"
        onClose={() => setIsCreateOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {createError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{createError}</span>
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#2D3A47]">
                Assign Learner
              </label>
              <select
                value={createForm.learnerName}
                onChange={(e) => {
                  const nextLearnerName = e.target.value;
                  const lObj = MOCK_LEARNERS.find(
                    (l) => l.name === nextLearnerName
                  );
                  const primary = lObj ? learnerAssignments[lObj.id] : undefined;
                  const primaryActive =
                    primary &&
                    activeInstructors.some(
                      (i) => i.name === primary.instructorName
                    );
                  setCreateError('');
                  setCreateForm((prev) => ({
                    ...prev,
                    learnerName: nextLearnerName,
                    instructorName: primaryActive
                      ? primary!.instructorName
                      : prev.instructorName,
                  }));
                }}
                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              >
                {MOCK_LEARNERS.map((l) => (
                  <option key={l.id} value={l.name}>
                    {l.name} ({l.courseName})
                  </option>
                ))}
              </select>
              {(() => {
                const lObj = MOCK_LEARNERS.find(
                  (l) => l.name === createForm.learnerName
                );
                const primary = lObj ? learnerAssignments[lObj.id] : undefined;
                return (
                  <p className="mt-1 text-[11px] text-[#2D3A47]/75">
                    Primary Instructor:{' '}
                    <span className="font-semibold text-[#B46A72]">
                      {primary ? primary.instructorName : 'Not assigned'}
                    </span>
                  </p>
                );
              })()}
            </div>
            <div>
              <label className="block text-sm font-medium text-[#2D3A47]">
                Assign Available Instructor
              </label>
              <select
                value={createForm.instructorName}
                onChange={(e) => {
                  setCreateError('');
                  setCreateForm((prev) => ({
                    ...prev,
                    instructorName: e.target.value,
                  }));
                }}
                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              >
                {activeInstructors.map((i) => (
                  <option key={i.id} value={i.name}>
                    {i.name} ({i.courses?.[0] || 'Car Learner'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#2D3A47]">
                Assign Available Vehicle
              </label>
              <select
                value={createForm.vehicleLabel}
                onChange={(e) => {
                  setCreateError('');
                  setCreateForm((prev) => ({
                    ...prev,
                    vehicleLabel: e.target.value,
                  }));
                }}
                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              >
                {availableVehicles.map((v) => {
                  const label = formatVehicleOptionLabel(v);
                  return (
                    <option key={v.id} value={label}>
                      {label} ({v.vehicleType})
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#2D3A47]">
                Lesson Type
              </label>
              <input
                required
                type="text"
                value={createForm.lessonType}
                onChange={(e) =>
                  setCreateForm((prev) => ({
                    ...prev,
                    lessonType: e.target.value,
                  }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#2D3A47]">
                Date
              </label>
              <input
                required
                type="date"
                value={createForm.date}
                onChange={(e) =>
                  setCreateForm((prev) => ({ ...prev, date: e.target.value }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#2D3A47]">
                Time
              </label>
              <input
                required
                type="text"
                value={createForm.time}
                onChange={(e) =>
                  setCreateForm((prev) => ({ ...prev, time: e.target.value }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setIsCreateOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-[#2D3A47] hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#B46A72] px-4 py-2 text-sm font-medium text-white hover:bg-[#9C565E] cursor-pointer"
            >
              Create Booking
            </button>
          </div>
        </form>
      </Modal>

      {/* Reschedule Modal */}
      <Modal
        isOpen={Boolean(rescheduling)}
        title="Reschedule Booking"
        subtitle={
          rescheduling
            ? `${rescheduling.id} · ${rescheduling.learnerName}`
            : undefined
        }
        onClose={() => setRescheduling(null)}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleReschedule} className="space-y-4">
          {rescheduleError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{rescheduleError}</span>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-[#2D3A47]">
              New Date
            </label>
            <input
              required
              type="date"
              value={rescheduleDate}
              onChange={(e) => setRescheduleDate(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#2D3A47]">
              New Time
            </label>
            <input
              required
              type="text"
              value={rescheduleTime}
              onChange={(e) => setRescheduleTime(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setRescheduling(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-[#2D3A47] hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#B46A72] px-4 py-2 text-sm font-medium text-white hover:bg-[#9C565E] cursor-pointer"
            >
              Confirm Reschedule
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
