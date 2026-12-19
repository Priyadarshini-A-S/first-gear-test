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
  MOCK_BOOKINGS,
  MOCK_INSTRUCTORS,
  MOCK_LEARNERS,
  MOCK_VEHICLES,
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
  const [createForm, setCreateForm] = useState({
    learnerName: MOCK_LEARNERS[0].name,
    instructorName:
      MOCK_INSTRUCTORS.find((i) => i.status === 'Active')?.name ||
      MOCK_INSTRUCTORS[0].name,
    vehicleLabel: (() => {
      const avail =
        MOCK_VEHICLES.find((v) => v.status !== 'Maintenance') ||
        MOCK_VEHICLES[0];
      return `${avail.model.split(' (')[0]} · ${avail.registrationNumber}`;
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
    () => MOCK_VEHICLES.filter((v) => v.status !== 'Maintenance'),
    []
  );

  const findBookingConflict = (
    date: string,
    time: string,
    instructorName: string,
    vehicleLabel: string,
    excludeBookingId?: string
  ): string | null => {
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
          <p className="font-medium text-[#0F172A]">{item.date}</p>
          <p className="text-xs text-slate-500">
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
          <p className="font-medium text-[#0F172A]">{item.learnerName}</p>
          <p className="text-xs text-slate-500">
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
          <p className="text-xs font-medium text-[#0F172A]">
            {item.lessonType}
          </p>
          <p className="text-[11px] text-slate-400">{item.vehicleLabel}</p>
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
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:text-[#0F172A]'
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
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:text-[#0F172A]'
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
              className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0F766E] cursor-pointer"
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
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0D9488] focus:outline-none"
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
                <span className="text-sm font-semibold text-[#0F172A]">
                  {date}
                </span>
                <span className="text-xs text-slate-400">
                  {items.length} {items.length === 1 ? 'session' : 'sessions'}
                </span>
              </div>
              <div className="mt-3 space-y-2.5">
                {items.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-lg border border-slate-100 bg-[#F8FAFC] p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F172A]">
                        <Clock className="h-3 w-3 text-[#0D9488]" />
                        {b.time}
                      </span>
                      <StatusBadge
                        label={b.status}
                        tone={STATUS_TONE[b.status]}
                      />
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-[#0F172A]">
                      {b.learnerName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {b.lessonType} · {b.instructorName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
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
              <label className="block text-sm font-medium text-[#0F172A]">
                Assign Learner
              </label>
              <select
                value={createForm.learnerName}
                onChange={(e) =>
                  setCreateForm((prev) => ({
                    ...prev,
                    learnerName: e.target.value,
                  }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              >
                {MOCK_LEARNERS.map((l) => (
                  <option key={l.id} value={l.name}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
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
                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              >
                {activeInstructors.map((i) => (
                  <option key={i.id} value={i.name}>
                    {i.name} ({i.transmission})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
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
                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              >
                {availableVehicles.map((v) => {
                  const label = `${v.model.split(' (')[0]} · ${v.registrationNumber}`;
                  return (
                    <option key={v.id} value={label}>
                      {label} ({v.category})
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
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
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                Date
              </label>
              <input
                required
                type="date"
                value={createForm.date}
                onChange={(e) =>
                  setCreateForm((prev) => ({ ...prev, date: e.target.value }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                Time
              </label>
              <input
                required
                type="text"
                value={createForm.time}
                onChange={(e) =>
                  setCreateForm((prev) => ({ ...prev, time: e.target.value }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setIsCreateOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0D9488] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F766E] cursor-pointer"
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
            <label className="block text-sm font-medium text-[#0F172A]">
              New Date
            </label>
            <input
              required
              type="date"
              value={rescheduleDate}
              onChange={(e) => setRescheduleDate(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#0F172A]">
              New Time
            </label>
            <input
              required
              type="text"
              value={rescheduleTime}
              onChange={(e) => setRescheduleTime(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#0D9488] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setRescheduling(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0D9488] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F766E] cursor-pointer"
            >
              Confirm Reschedule
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
