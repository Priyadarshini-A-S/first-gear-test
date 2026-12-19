import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, MapPin, Navigation, Square } from 'lucide-react';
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
import { loadFleetVehicles } from '../../data/fleetStore';
import {
  clearVehicleGpsWatch,
  startVehicleGpsWatch,
  stopLiveGpsForVehicle,
} from '../../data/liveGpsService';
import type { LiveGpsEntry } from '../../data/liveGpsService';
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

  const fleetVehicles = useMemo(() => loadFleetVehicles(), []);
  const [gpsVehicleReg, setGpsVehicleReg] = useState<string>(
    () => fleetVehicles[0]?.registrationNumber || ''
  );
  const [isSharingGps, setIsSharingGps] = useState(false);
  const [liveGps, setLiveGps] = useState<LiveGpsEntry | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      clearVehicleGpsWatch(watchIdRef.current);
    };
  }, []);

  const handleStartGps = () => {
    const vehicle = fleetVehicles.find(
      (v) => v.registrationNumber === gpsVehicleReg
    );
    if (!vehicle) return;
    setGpsError(null);
    clearVehicleGpsWatch(watchIdRef.current);

    const id = startVehicleGpsWatch({
      registrationNumber: vehicle.registrationNumber,
      vehicleModel: vehicle.model,
      instructorName: user?.name || 'Instructor',
      onUpdate: (entry) => {
        setLiveGps(entry);
        setIsSharingGps(true);
        setGpsError(null);
      },
      onError: (msg) => {
        setGpsError(msg);
      },
    });

    if (id !== null) {
      watchIdRef.current = id;
      setIsSharingGps(true);
    }
  };

  const handleStopGps = () => {
    clearVehicleGpsWatch(watchIdRef.current);
    watchIdRef.current = null;
    if (gpsVehicleReg) {
      stopLiveGpsForVehicle(gpsVehicleReg);
    }
    setIsSharingGps(false);
    setLiveGps(null);
  };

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
          <p className="font-medium text-[#2D3A47]">{item.date}</p>
          <p className="text-xs text-[#374151]">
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
          <p className="font-medium text-[#2D3A47]">
            {item.learnerUser?.name || 'Unknown'}
          </p>
          <p className="text-xs text-[#374151]">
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

      {/* Live Lesson GPS Sharing (Device Geolocation watchPosition) */}
      <div className="rounded-2xl border border-[#2D3A47]/15 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isSharingGps
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-[#FFF7E6] text-[#B46A72]'
              }`}
            >
              <Navigation className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-[#2D3A47]">
                  Live Lesson GPS Tracking
                </h2>
                {isSharingGps && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-pulse" />
                    Active
                  </span>
                )}
              </div>
              <p className="text-xs text-[#2D3A47]/75">
                {liveGps
                  ? `Sharing ${liveGps.registrationNumber} · Lat ${liveGps.lat.toFixed(
                      4
                    )}, Lng ${liveGps.lng.toFixed(4)} (±${liveGps.accuracy}m)`
                  : 'Select your lesson vehicle and start GPS to broadcast your device location to Admin Fleet Overview.'}
              </p>
              {gpsError && (
                <p className="mt-1 text-xs font-semibold text-rose-600">
                  {gpsError}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={gpsVehicleReg}
              disabled={isSharingGps}
              onChange={(e) => setGpsVehicleReg(e.target.value)}
              aria-label="Select vehicle for live GPS"
              className="rounded-xl border border-[#2D3A47]/15 bg-[#FFF7E6]/60 px-3 py-2 text-xs font-semibold text-[#2D3A47] focus:border-[#B46A72] focus:outline-none disabled:opacity-60"
            >
              {fleetVehicles.map((v) => (
                <option key={v.id} value={v.registrationNumber}>
                  {v.model} ({v.registrationNumber})
                </option>
              ))}
            </select>

            {!isSharingGps ? (
              <button
                type="button"
                onClick={handleStartGps}
                className="inline-flex items-center gap-2 rounded-xl bg-[#B46A72] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9C565E] transition-colors cursor-pointer"
              >
                <MapPin className="h-3.5 w-3.5" />
                Start Lesson GPS
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopGps}
                className="inline-flex items-center gap-2 rounded-xl bg-[#2D3A47] px-4 py-2 text-xs font-semibold text-[#FFF7E6] hover:bg-[#1E2730] transition-colors cursor-pointer"
              >
                <Square className="h-3.5 w-3.5" />
                Stop GPS
              </button>
            )}
          </div>
        </div>
      </div>

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by learner, vehicle, or booking ID..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by booking status"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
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
            <div className="grid grid-cols-1 gap-4 rounded-xl bg-[#FFF7E6] p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-[#374151]">Date &amp; Time</p>
                <p className="text-sm font-medium text-[#2D3A47]">
                  {selected.date} · {selected.startTime} – {selected.endTime}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#374151]">Status</p>
                <div className="mt-1">
                  <StatusBadge
                    label={selected.booking.status}
                    tone={STATUS_TONE[selected.booking.status]}
                  />
                </div>
              </div>
              <div>
                <p className="text-xs text-[#374151]">Learner</p>
                <p className="text-sm font-medium text-[#2D3A47]">
                  {selected.learnerUser?.name || 'Unknown'}
                </p>
                <p className="text-xs text-[#374151]">
                  {selected.learnerUser?.phone || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#374151]">Vehicle</p>
                <p className="text-sm font-medium text-[#2D3A47]">
                  {selected.vehicle
                    ? `${selected.vehicle.model} (${selected.vehicle.registration_number})`
                    : 'Not assigned'}
                </p>
                {selected.vehicle && (
                  <p className="text-xs text-[#374151]">
                    Type: {selected.vehicle.vehicle_type}
                  </p>
                )}
              </div>
            </div>

            {linkedRecord && (
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#B46A72]">
                  Linked Lesson Record
                </p>
                <p className="mt-2 text-sm font-medium text-[#2D3A47]">
                  Topics: {linkedRecord.topics}
                </p>
                <p className="mt-1 text-xs text-[#2D3A47]">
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
