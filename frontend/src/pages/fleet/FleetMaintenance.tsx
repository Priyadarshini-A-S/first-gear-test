import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Eye,
  IndianRupee,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Wrench,
} from 'lucide-react';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import {
  MaintenanceStatusBadge,
  VehicleStatusBadge,
} from '../../components/fleet/FleetBadges';
import {
  daysBetweenDates,
  getDocumentValidity,
  getTodayDateStr,
  loadFleetDocuments,
  loadFleetMaintenance,
  loadFleetVehicles,
  saveFleetMaintenance,
  saveFleetVehicles,
} from '../../data/fleetStore';
import { MOCK_BOOKINGS } from '../../data/mockAdminData';
import type {
  FleetMaintenanceRecord,
  FleetVehicle,
  MaintenanceStatus,
  MaintenanceType,
} from '../../types/fleet';

type MaintenanceTab = 'history' | 'schedule' | 'expenses';

interface MaintenanceFormState {
  vehicleId: string;
  maintenanceType: MaintenanceType;
  description: string;
  startDate: string;
  expectedCompletionDate: string;
  actualCompletionDate: string;
  serviceDate: string;
  cost: string;
  serviceProvider: string;
  odometerReading: string;
  nextServiceDate: string;
  status: MaintenanceStatus;
  remarks: string;
}

const MAINTENANCE_TYPES: MaintenanceType[] = [
  'Periodic Service',
  'Oil Change',
  'Brake Repair',
  'Tyre Replacement',
  'Engine Repair',
  'General Repair',
  'Other',
];

const MAINTENANCE_STATUSES: MaintenanceStatus[] = [
  'Scheduled',
  'In Progress',
  'Completed',
  'Cancelled',
];

export default function FleetMaintenance() {
  const today = getTodayDateStr();
  const [vehicles, setVehicles] = useState<FleetVehicle[]>(loadFleetVehicles);
  const [records, setRecords] =
    useState<FleetMaintenanceRecord[]>(loadFleetMaintenance);
  const [documents] = useState(() => loadFleetDocuments());

  const [activeTab, setActiveTab] = useState<MaintenanceTab>('history');
  const [search, setSearch] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | MaintenanceType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | MaintenanceStatus>(
    'ALL'
  );
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<FleetMaintenanceRecord | null>(null);
  const [viewing, setViewing] = useState<FleetMaintenanceRecord | null>(null);
  const [updatingStatusFor, setUpdatingStatusFor] =
    useState<FleetMaintenanceRecord | null>(null);
  const [newStatusValue, setNewStatusValue] =
    useState<MaintenanceStatus>('In Progress');
  const [formError, setFormError] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 5000);
  };

  const createDefaultForm = (): MaintenanceFormState => {
    const first = vehicles[0];
    return {
      vehicleId: first?.id || '',
      maintenanceType: 'Periodic Service',
      description: '',
      startDate: today,
      expectedCompletionDate: today,
      actualCompletionDate: '',
      serviceDate: today,
      cost: '0',
      serviceProvider: '',
      odometerReading: String(first?.odometerReading || 0),
      nextServiceDate: '',
      status: 'Scheduled',
      remarks: '',
    };
  };

  const [form, setForm] = useState<MaintenanceFormState>(createDefaultForm);

  const vehicleMap = useMemo(
    () => new Map(vehicles.map((v) => [v.id, v])),
    [vehicles]
  );

  const selectedFormVehicle = useMemo(
    () => vehicleMap.get(form.vehicleId) || null,
    [vehicleMap, form.vehicleId]
  );

  const upcomingVehicles = useMemo(
    () =>
      vehicles.filter((v) => {
        if (v.status === 'Retired') return false;
        const diff = daysBetweenDates(today, v.nextServiceDate);
        return diff >= 0 && diff <= 30;
      }),
    [vehicles, today]
  );

  const overdueVehicles = useMemo(
    () =>
      vehicles.filter((v) => {
        if (v.status === 'Retired') return false;
        const diff = daysBetweenDates(today, v.nextServiceDate);
        return diff < 0;
      }),
    [vehicles, today]
  );

  const stats = useMemo(() => {
    const total = records.length;
    const vehiclesUnderMaintenance = vehicles.filter(
      (v) => v.status === 'Under Maintenance'
    ).length;
    const totalExpenses = records
      .filter((r) => r.status !== 'Cancelled')
      .reduce((sum, r) => sum + (r.cost || 0), 0);
    return {
      total,
      vehiclesUnderMaintenance,
      upcoming: upcomingVehicles.length,
      overdue: overdueVehicles.length,
      totalExpenses,
    };
  }, [records, vehicles, upcomingVehicles.length, overdueVehicles.length]);

  const hasActiveFilters =
    search.trim() !== '' ||
    vehicleFilter !== 'ALL' ||
    typeFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    fromDate !== '' ||
    toDate !== '';

  const clearFilters = () => {
    setSearch('');
    setVehicleFilter('ALL');
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setFromDate('');
    setToDate('');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (vehicleFilter !== 'ALL' && r.vehicleId !== vehicleFilter) return false;
      if (typeFilter !== 'ALL' && r.maintenanceType !== typeFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (fromDate && r.serviceDate < fromDate) return false;
      if (toDate && r.serviceDate > toDate) return false;
      if (!q) return true;
      const v = vehicleMap.get(r.vehicleId);
      return (
        r.maintenanceType.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.serviceProvider.toLowerCase().includes(q) ||
        (v?.name.toLowerCase().includes(q) ?? false) ||
        (v?.registrationNumber.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    records,
    vehicleFilter,
    typeFilter,
    statusFilter,
    fromDate,
    toDate,
    search,
    vehicleMap,
  ]);

  const conflictingBookings = useMemo(() => {
    const v = vehicleMap.get(form.vehicleId);
    if (!v || !form.startDate || !form.expectedCompletionDate) return [];
    return MOCK_BOOKINGS.filter(
      (b) =>
        (b.status === 'Scheduled' || b.status === 'Rescheduled') &&
        b.vehicleLabel.includes(v.registrationNumber) &&
        b.date >= form.startDate &&
        b.date <= form.expectedCompletionDate
    );
  }, [form.vehicleId, form.startDate, form.expectedCompletionDate, vehicleMap]);

  const expenseByType = useMemo(() => {
    const map = new Map<MaintenanceType, number>();
    for (const r of records) {
      if (r.status === 'Cancelled') continue;
      map.set(
        r.maintenanceType,
        (map.get(r.maintenanceType) || 0) + (r.cost || 0)
      );
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [records]);

  const expenseByVehicle = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of records) {
      if (r.status === 'Cancelled') continue;
      map.set(r.vehicleId, (map.get(r.vehicleId) || 0) + (r.cost || 0));
    }
    return Array.from(map.entries())
      .map(([vehicleId, total]) => ({
        vehicleId,
        vehicle: vehicleMap.get(vehicleId),
        total,
      }))
      .sort((a, b) => b.total - a.total);
  }, [records, vehicleMap]);

  const openAdd = () => {
    setEditing(null);
    setForm(createDefaultForm());
    setFormError('');
    setIsFormOpen(true);
  };

  const openEdit = (r: FleetMaintenanceRecord) => {
    setEditing(r);
    setForm({
      vehicleId: r.vehicleId,
      maintenanceType: r.maintenanceType,
      description: r.description,
      startDate: r.startDate,
      expectedCompletionDate: r.expectedCompletionDate,
      actualCompletionDate: r.actualCompletionDate || '',
      serviceDate: r.serviceDate,
      cost: String(r.cost),
      serviceProvider: r.serviceProvider,
      odometerReading: String(r.odometerReading),
      nextServiceDate: r.nextServiceDate,
      status: r.status,
      remarks: r.remarks,
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const syncVehicleAvailability = (
    updatedRecords: FleetMaintenanceRecord[],
    targetVehicleId: string,
    newNextServiceDate?: string,
    newServiceDate?: string,
    newOdometer?: number
  ): string | null => {
    const hasActiveMaint = updatedRecords.some(
      (r) => r.vehicleId === targetVehicleId && r.status === 'In Progress'
    );

    const hasExpiredMandatoryDoc = documents.some(
      (d) =>
        d.vehicleId === targetVehicleId &&
        (d.documentType === 'Insurance' ||
          d.documentType === 'Registration Certificate' ||
          d.documentType === 'Pollution Under Control Certificate') &&
        getDocumentValidity(d.expiryDate, today).status === 'Expired'
    );

    let restrictionNote: string | null = null;

    const nextVehicles = vehicles.map((v) => {
      if (v.id !== targetVehicleId) return v;

      const updatedMeta = {
        ...v,
        lastServiceDate: newServiceDate || v.lastServiceDate,
        nextServiceDate: newNextServiceDate || v.nextServiceDate,
        odometerReading:
          newOdometer !== undefined
            ? Math.max(v.odometerReading, newOdometer)
            : v.odometerReading,
      };

      if (v.status === 'Retired' || v.status === 'Out of Service') {
        restrictionNote = `${v.model} remains ${v.status}.`;
        return updatedMeta;
      }

      if (hasActiveMaint) {
        return { ...updatedMeta, status: 'Under Maintenance' as const };
      }

      if (hasExpiredMandatoryDoc) {
        restrictionNote = `${v.model} has an expired mandatory document and cannot be marked Available.`;
        return { ...updatedMeta, status: 'Out of Service' as const };
      }

      return { ...updatedMeta, status: 'Available' as const };
    });

    saveFleetVehicles(nextVehicles);
    setVehicles(nextVehicles);
    return restrictionNote;
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cost = Number(form.cost);
    const odometer = Number(form.odometerReading);

    if (!form.vehicleId) {
      setFormError('Please select a vehicle.');
      return;
    }
    if (!form.maintenanceType) {
      setFormError('Maintenance type is required.');
      return;
    }
    if (!form.description.trim()) {
      setFormError('Description is required.');
      return;
    }
    if (!form.serviceDate) {
      setFormError('Service date is required.');
      return;
    }
    if (Number.isNaN(cost) || cost < 0) {
      setFormError('Maintenance cost cannot be negative.');
      return;
    }
    if (Number.isNaN(odometer) || odometer < 0) {
      setFormError('Odometer reading cannot be negative.');
      return;
    }
    if (form.nextServiceDate && form.nextServiceDate < form.serviceDate) {
      setFormError(
        'Next service date cannot be earlier than the service date.'
      );
      return;
    }
    if (
      form.startDate &&
      form.expectedCompletionDate &&
      form.expectedCompletionDate < form.startDate
    ) {
      setFormError(
        'Expected completion date cannot be earlier than maintenance start date.'
      );
      return;
    }

    if (!editing) {
      const duplicate = records.some(
        (r) =>
          r.vehicleId === form.vehicleId &&
          r.maintenanceType === form.maintenanceType &&
          r.serviceDate === form.serviceDate &&
          r.description.trim().toLowerCase() ===
            form.description.trim().toLowerCase()
      );
      if (duplicate) {
        setFormError(
          'An identical maintenance record already exists for this vehicle and date.'
        );
        return;
      }
    }

    let nextRecords: FleetMaintenanceRecord[];
    if (editing) {
      nextRecords = records.map((r) =>
        r.id === editing.id
          ? {
              ...r,
              vehicleId: form.vehicleId,
              maintenanceType: form.maintenanceType,
              description: form.description.trim(),
              startDate: form.startDate || form.serviceDate,
              expectedCompletionDate:
                form.expectedCompletionDate || form.serviceDate,
              actualCompletionDate: form.actualCompletionDate || undefined,
              serviceDate: form.serviceDate,
              cost,
              serviceProvider: form.serviceProvider.trim() || 'In-house',
              odometerReading: odometer,
              nextServiceDate: form.nextServiceDate,
              status: form.status,
              remarks: form.remarks.trim(),
            }
          : r
      );
    } else {
      const created: FleetMaintenanceRecord = {
        id: `MNT-${500 + records.length + 1}`,
        vehicleId: form.vehicleId,
        maintenanceType: form.maintenanceType,
        description: form.description.trim(),
        startDate: form.startDate || form.serviceDate,
        expectedCompletionDate:
          form.expectedCompletionDate || form.serviceDate,
        actualCompletionDate: form.actualCompletionDate || undefined,
        serviceDate: form.serviceDate,
        cost,
        serviceProvider: form.serviceProvider.trim() || 'In-house',
        odometerReading: odometer,
        nextServiceDate: form.nextServiceDate,
        status: form.status,
        remarks: form.remarks.trim(),
      };
      nextRecords = [created, ...records];
    }

    saveFleetMaintenance(nextRecords);
    setRecords(nextRecords);
    const note = syncVehicleAvailability(
      nextRecords,
      form.vehicleId,
      form.nextServiceDate,
      form.serviceDate,
      odometer
    );
    setIsFormOpen(false);
    showToast(
      note
        ? `Maintenance record saved. Note: ${note}`
        : editing
        ? 'Maintenance record updated in local state.'
        : 'Maintenance record added to local state.'
    );
  };

  const handleConfirmStatusUpdate = () => {
    if (!updatingStatusFor) return;
    const nextRecords = records.map((r) =>
      r.id === updatingStatusFor.id
        ? {
            ...r,
            status: newStatusValue,
            actualCompletionDate:
              newStatusValue === 'Completed'
                ? r.actualCompletionDate || today
                : r.actualCompletionDate,
          }
        : r
    );
    saveFleetMaintenance(nextRecords);
    setRecords(nextRecords);
    const note = syncVehicleAvailability(
      nextRecords,
      updatingStatusFor.vehicleId
    );
    setUpdatingStatusFor(null);
    showToast(
      note
        ? `Status updated to ${newStatusValue}. ${note}`
        : `Maintenance status updated to ${newStatusValue}.`
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Maintenance & Servicing"
        description="Track vehicle servicing, repairs, maintenance expenses and upcoming service schedules."
        actions={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-xl bg-[#B46A72] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9C565E] transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="h-4 w-4" />
            Add Maintenance Record
          </button>
        }
      />

      {toastMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMessage} (Mock frontend state)</span>
        </div>
      )}

      {/* 5 Summary Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="flex items-center gap-3 rounded-2xl border border-[#2D3A47]/12 bg-white p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF7E6] text-[#2D3A47]">
            <Wrench className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/70">
              Total Maintenance Records
            </div>
            <div className="text-xl font-bold text-[#2D3A47]">
              {stats.total}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[#B46A72]/25 bg-[#F7C8D3]/35 p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#B46A72]">
            <Wrench className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/70">
              Vehicles Under Maintenance
            </div>
            <div className="text-xl font-bold text-[#2D3A47]">
              {stats.vehiclesUnderMaintenance}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[#A9B7C6]/45 bg-[#A9B7C6]/25 p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#2D3A47]">
            <CalendarClock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/70">
              Upcoming Servicing
            </div>
            <div className="text-xl font-bold text-[#2D3A47]">
              {stats.upcoming}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-rose-700">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/70">
              Overdue Servicing
            </div>
            <div className="text-xl font-bold text-[#2D3A47]">
              {stats.overdue}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[#A8B58A]/40 bg-[#A8B58A]/20 p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-700">
            <IndianRupee className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/70">
              Total Maintenance Expenses
            </div>
            <div className="text-xl font-bold text-[#2D3A47]">
              ₹{stats.totalExpenses.toLocaleString('en-IN')}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#2D3A47]/10 pb-2">
        {(
          [
            { key: 'history', label: 'Maintenance History' },
            { key: 'schedule', label: 'Service Schedule' },
            { key: 'expenses', label: 'Expense Tracking' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === tab.key
                ? 'bg-[#2D3A47] text-[#FFF7E6]'
                : 'bg-white text-[#2D3A47] border border-[#2D3A47]/12 hover:bg-[#FFF7E6]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: MAINTENANCE HISTORY */}
      {activeTab === 'history' && (
        <>
          <div className="space-y-3 rounded-2xl border border-[#2D3A47]/12 bg-white p-4 shadow-xs">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2D3A47]/55" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by vehicle name, registration #, maintenance type, or provider..."
                  className="w-full rounded-xl border border-[#2D3A47]/15 bg-[#FFF7E6]/45 py-2.5 pl-10 pr-4 text-sm text-[#2D3A47] placeholder-[#2D3A47]/55 focus:border-[#B46A72] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={vehicleFilter}
                  onChange={(e) => setVehicleFilter(e.target.value)}
                  aria-label="Filter by vehicle"
                  className="rounded-xl border border-[#2D3A47]/15 bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
                >
                  <option value="ALL">All Vehicles</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.model} ({v.registrationNumber})
                    </option>
                  ))}
                </select>

                <select
                  value={typeFilter}
                  onChange={(e) =>
                    setTypeFilter(e.target.value as 'ALL' | MaintenanceType)
                  }
                  aria-label="Filter by maintenance type"
                  className="rounded-xl border border-[#2D3A47]/15 bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
                >
                  <option value="ALL">All Types</option>
                  {MAINTENANCE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as 'ALL' | MaintenanceStatus)
                  }
                  aria-label="Filter by maintenance status"
                  className="rounded-xl border border-[#2D3A47]/15 bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
                >
                  <option value="ALL">All Statuses</option>
                  {MAINTENANCE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#2D3A47]">
                <span className="font-semibold">Service Date Range:</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  aria-label="Service from date"
                  className="rounded-lg border border-[#2D3A47]/15 px-2.5 py-1.5 text-xs focus:border-[#B46A72] focus:outline-none"
                />
                <span>to</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  aria-label="Service to date"
                  className="rounded-lg border border-[#2D3A47]/15 px-2.5 py-1.5 text-xs focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#B46A72]/30 bg-[#FFF7E6] px-3 py-1.5 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#B46A72]" />
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#2D3A47]/12 bg-white shadow-xs">
            <div className="no-scrollbar overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#2D3A47]/10 bg-[#FFF7E6] text-xs font-bold uppercase tracking-wider text-[#2D3A47]">
                  <tr>
                    <th className="px-4 py-3.5">Vehicle</th>
                    <th className="px-4 py-3.5">Registration #</th>
                    <th className="px-4 py-3.5">Maintenance Type</th>
                    <th className="px-4 py-3.5">Description</th>
                    <th className="px-4 py-3.5">Service Date</th>
                    <th className="px-4 py-3.5">Cost</th>
                    <th className="px-4 py-3.5">Service Provider</th>
                    <th className="px-4 py-3.5">Next Service</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2D3A47]/10">
                  {filtered.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        className="px-4 py-10 text-center text-sm text-[#2D3A47]/70"
                      >
                        No maintenance records match your filters.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((r) => {
                      const v = vehicleMap.get(r.vehicleId);
                      return (
                        <tr
                          key={r.id}
                          className="hover:bg-[#FFF7E6]/45 transition-colors"
                        >
                          <td className="px-4 py-3.5 font-semibold text-[#2D3A47]">
                            {v?.model || r.vehicleId}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="inline-block rounded-md border border-[#B46A72]/35 bg-[#FFF7E6] px-2 py-0.5 font-mono text-xs font-bold text-[#2D3A47]">
                              {v?.registrationNumber || '—'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 font-medium text-[#2D3A47]">
                            {r.maintenanceType}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[#2D3A47]/80 max-w-[200px] truncate">
                            {r.description || '—'}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[#2D3A47]">
                            {r.serviceDate}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-[#2D3A47]">
                            ₹{r.cost.toLocaleString('en-IN')}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[#2D3A47]">
                            {r.serviceProvider}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[#2D3A47]">
                            {r.nextServiceDate || '—'}
                          </td>
                          <td className="px-4 py-3.5">
                            <MaintenanceStatusBadge status={r.status} />
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setViewing(r)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#2D3A47]/15 bg-white px-2 py-1 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => openEdit(r)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#2D3A47]/15 bg-white px-2 py-1 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setUpdatingStatusFor(r);
                                  setNewStatusValue(r.status);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#B46A72]/30 bg-[#FFF7E6] px-2 py-1 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
                              >
                                <RefreshCw className="h-3 w-3 text-[#B46A72]" />
                                Status
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TAB 2: SERVICE SCHEDULE (UPCOMING & OVERDUE) */}
      {activeTab === 'schedule' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#A9B7C6]/50 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#2D3A47]">
                Upcoming Servicing (≤30 days)
              </h2>
              <span className="rounded-full bg-[#A9B7C6]/35 px-2.5 py-0.5 text-xs font-bold text-[#2D3A47]">
                {upcomingVehicles.length}
              </span>
            </div>
            {upcomingVehicles.length === 0 ? (
              <p className="text-xs text-[#2D3A47]/70">
                No vehicles due for servicing in the next 30 days.
              </p>
            ) : (
              <div className="space-y-2.5">
                {upcomingVehicles.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#A9B7C6]/45 bg-[#A9B7C6]/15 p-3.5 text-xs"
                  >
                    <div>
                      <div className="font-bold text-[#2D3A47]">
                        {v.model} ({v.registrationNumber})
                      </div>
                      <div className="mt-0.5 text-[#2D3A47]/80">
                        Last: {v.lastServiceDate} · Next: {v.nextServiceDate}
                      </div>
                    </div>
                    <VehicleStatusBadge status={v.status} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#B46A72]/35 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#2D3A47]">
                Overdue Servicing
              </h2>
              <span className="rounded-full bg-[#F7C8D3]/60 px-2.5 py-0.5 text-xs font-bold text-[#2D3A47]">
                {overdueVehicles.length}
              </span>
            </div>
            {overdueVehicles.length === 0 ? (
              <p className="text-xs text-[#2D3A47]/70">
                No overdue vehicle servicing.
              </p>
            ) : (
              <div className="space-y-2.5">
                {overdueVehicles.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#B46A72]/30 bg-[#F7C8D3]/30 p-3.5 text-xs"
                  >
                    <div>
                      <div className="font-bold text-[#2D3A47]">
                        {v.model} ({v.registrationNumber})
                      </div>
                      <div className="mt-0.5 text-[#2D3A47]/80">
                        Last: {v.lastServiceDate} · Due: {v.nextServiceDate}
                      </div>
                    </div>
                    <VehicleStatusBadge status={v.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: EXPENSE TRACKING */}
      {activeTab === 'expenses' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#2D3A47]/12 bg-white p-5 shadow-xs space-y-3">
            <h2 className="text-base font-bold text-[#2D3A47]">
              Expenses by Maintenance Type
            </h2>
            <div className="space-y-2">
              {expenseByType.map(([type, total]) => (
                <div
                  key={type}
                  className="flex items-center justify-between rounded-xl border border-[#2D3A47]/10 bg-[#FFF7E6]/50 px-3.5 py-2.5 text-sm"
                >
                  <span className="font-medium text-[#2D3A47]">{type}</span>
                  <span className="font-bold text-[#2D3A47]">
                    ₹{total.toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#2D3A47]/12 bg-white p-5 shadow-xs space-y-3">
            <h2 className="text-base font-bold text-[#2D3A47]">
              Expenses by Vehicle
            </h2>
            <div className="space-y-2">
              {expenseByVehicle.map((item) => (
                <div
                  key={item.vehicleId}
                  className="flex items-center justify-between rounded-xl border border-[#2D3A47]/10 bg-[#FFF7E6]/50 px-3.5 py-2.5 text-sm"
                >
                  <span className="font-medium text-[#2D3A47]">
                    {item.vehicle?.model || item.vehicleId}{' '}
                    <span className="font-mono text-xs text-[#B46A72]">
                      ({item.vehicle?.registrationNumber || ''})
                    </span>
                  </span>
                  <span className="font-bold text-[#2D3A47]">
                    ₹{item.total.toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Maintenance Modal */}
      <Modal
        isOpen={isFormOpen}
        title={
          editing
            ? `Edit Maintenance (${editing.id})`
            : 'Add Maintenance Record'
        }
        onClose={() => setIsFormOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {formError}
            </div>
          )}

          {conflictingBookings.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-700" />
                Booking Conflict Warning ({conflictingBookings.length})
              </div>
              <p className="mt-1">
                Future bookings overlap with this maintenance window:{' '}
                {conflictingBookings
                  .map((b) => `${b.id} (${b.date} ${b.time})`)
                  .join(', ')}
                .
              </p>
            </div>
          )}

          {/* Section A: Vehicle Information */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#B46A72] mb-2">
              A. Vehicle Information
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Select Vehicle *
                </label>
                <select
                  value={form.vehicleId}
                  onChange={(e) => {
                    const v = vehicleMap.get(e.target.value);
                    setForm((p) => ({
                      ...p,
                      vehicleId: e.target.value,
                      odometerReading: v
                        ? String(v.odometerReading)
                        : p.odometerReading,
                    }));
                  }}
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.model} ({v.registrationNumber})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Registration Number (Auto)
                </label>
                <input
                  readOnly
                  value={selectedFormVehicle?.registrationNumber || ''}
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-[#FFF7E6]/60 px-3 py-2 text-sm font-mono text-[#2D3A47]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Vehicle Model (Auto)
                </label>
                <input
                  readOnly
                  value={selectedFormVehicle?.model || ''}
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-[#FFF7E6]/60 px-3 py-2 text-sm text-[#2D3A47]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Odometer Reading (km)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.odometerReading}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, odometerReading: e.target.value }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section B: Maintenance Information */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#B46A72] mb-2">
              B. Maintenance Information
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Maintenance Type *
                </label>
                <select
                  value={form.maintenanceType}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      maintenanceType: e.target.value as MaintenanceType,
                    }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                >
                  {MAINTENANCE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Service Date *
                </label>
                <input
                  required
                  type="date"
                  value={form.serviceDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, serviceDate: e.target.value }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Maintenance Start Date
                </label>
                <input
                  type="date"
                  value={form.startDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, startDate: e.target.value }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Expected End Date
                </label>
                <input
                  type="date"
                  value={form.expectedCompletionDate}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      expectedCompletionDate: e.target.value,
                    }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Maintenance Cost (₹) *
                </label>
                <input
                  required
                  type="number"
                  min={0}
                  value={form.cost}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, cost: e.target.value }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Service Provider
                </label>
                <input
                  type="text"
                  value={form.serviceProvider}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, serviceProvider: e.target.value }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Next Service Date
                </label>
                <input
                  type="date"
                  value={form.nextServiceDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, nextServiceDate: e.target.value }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  C. Maintenance Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      status: e.target.value as MaintenanceStatus,
                    }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                >
                  {MAINTENANCE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3">
              <label className="block text-xs font-bold text-[#2D3A47]">
                Description *
              </label>
              <textarea
                required
                rows={2}
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
                className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>

            <div className="mt-3">
              <label className="block text-xs font-bold text-[#2D3A47]">
                Remarks
              </label>
              <input
                type="text"
                value={form.remarks}
                onChange={(e) =>
                  setForm((p) => ({ ...p, remarks: e.target.value }))
                }
                className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-[#2D3A47] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#B46A72] px-4 py-2 text-sm font-semibold text-white hover:bg-[#9C565E] cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              Save Record
            </button>
          </div>
        </form>
      </Modal>

      {/* View Maintenance Details Modal */}
      <Modal
        isOpen={Boolean(viewing)}
        title={viewing ? `Maintenance Details — ${viewing.id}` : ''}
        onClose={() => setViewing(null)}
        maxWidthClass="max-w-xl"
      >
        {viewing && (
          <div className="space-y-4 text-xs text-[#2D3A47]">
            <div className="rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-4 space-y-1">
              <div className="font-bold uppercase text-[#B46A72]">
                Vehicle Details
              </div>
              <div>
                <strong>Vehicle:</strong>{' '}
                {vehicleMap.get(viewing.vehicleId)?.name || viewing.vehicleId}
              </div>
              <div>
                <strong>Model:</strong>{' '}
                {vehicleMap.get(viewing.vehicleId)?.model || '—'}
              </div>
              <div>
                <strong>Registration Number:</strong>{' '}
                {vehicleMap.get(viewing.vehicleId)?.registrationNumber || '—'}
              </div>
            </div>

            <div className="rounded-xl border border-[#2D3A47]/12 bg-white p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold uppercase text-[#B46A72]">
                  Maintenance Details
                </span>
                <MaintenanceStatusBadge status={viewing.status} />
              </div>
              <div>
                <strong>Type:</strong> {viewing.maintenanceType}
              </div>
              <div>
                <strong>Description:</strong> {viewing.description}
              </div>
              <div>
                <strong>Service Date:</strong> {viewing.serviceDate} ·{' '}
                <strong>Next Service:</strong>{' '}
                {viewing.nextServiceDate || '—'}
              </div>
              <div>
                <strong>Cost:</strong> ₹{viewing.cost.toLocaleString('en-IN')} ·{' '}
                <strong>Provider:</strong> {viewing.serviceProvider}
              </div>
              <div>
                <strong>Odometer Reading:</strong>{' '}
                {viewing.odometerReading.toLocaleString()} km
              </div>
              {viewing.remarks && (
                <div>
                  <strong>Remarks:</strong> {viewing.remarks}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Quick Update Status Modal */}
      <Modal
        isOpen={Boolean(updatingStatusFor)}
        title="Update Maintenance Status"
        onClose={() => setUpdatingStatusFor(null)}
      >
        {updatingStatusFor && (
          <div className="space-y-4 text-sm text-[#2D3A47]">
            <p className="text-xs">
              Update status for{' '}
              <strong>
                {vehicleMap.get(updatingStatusFor.vehicleId)?.model} (
                {
                  vehicleMap.get(updatingStatusFor.vehicleId)
                    ?.registrationNumber
                }
                )
              </strong>{' '}
              — {updatingStatusFor.maintenanceType}:
            </p>
            <select
              value={newStatusValue}
              onChange={(e) =>
                setNewStatusValue(e.target.value as MaintenanceStatus)
              }
              className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
            >
              {MAINTENANCE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUpdatingStatusFor(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#2D3A47] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmStatusUpdate}
                className="rounded-xl bg-[#B46A72] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9C565E] cursor-pointer"
              >
                Update Status
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
