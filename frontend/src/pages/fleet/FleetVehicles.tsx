import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  Calendar,
  Car,
  CheckCircle2,
  Eye,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Wrench,
  XCircle,
} from 'lucide-react';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import {
  DocumentValidityBadge,
  MaintenanceStatusBadge,
  VehicleStatusBadge,
  VehicleTypeBadge,
} from '../../components/fleet/FleetBadges';
import {
  getDocumentValidity,
  getTodayDateStr,
  loadFleetDocuments,
  loadFleetMaintenance,
  loadFleetVehicles,
  saveFleetVehicles,
} from '../../data/fleetStore';
import { MOCK_BOOKINGS } from '../../data/mockAdminData';
import type {
  FleetFuelType,
  FleetTransmissionType,
  FleetVehicle,
  FleetVehicleStatus,
  FleetVehicleType,
} from '../../types/fleet';

interface VehicleFormState {
  registrationNumber: string;
  name: string;
  model: string;
  vehicleType: FleetVehicleType;
  manufacturer: string;
  manufacturingYear: string;
  fuelType: FleetFuelType;
  transmission: FleetTransmissionType;
  purchaseDate: string;
  odometerReading: string;
  status: FleetVehicleStatus;
  insuranceProvider: string;
  insuranceExpiryDate: string;
  lastServiceDate: string;
  nextServiceDate: string;
  notes: string;
}

function emptyForm(): VehicleFormState {
  const today = getTodayDateStr();
  return {
    registrationNumber: '',
    name: '',
    model: '',
    vehicleType: 'Car',
    manufacturer: '',
    manufacturingYear: String(new Date().getFullYear()),
    fuelType: 'Petrol',
    transmission: 'Manual',
    purchaseDate: today,
    odometerReading: '0',
    status: 'Available',
    insuranceProvider: '',
    insuranceExpiryDate: '',
    lastServiceDate: today,
    nextServiceDate: '',
    notes: '',
  };
}

function normalizeRegKey(reg: string): string {
  return reg.trim().toUpperCase().replace(/\s+/g, '');
}

export default function FleetVehicles() {
  const navigate = useNavigate();
  const today = getTodayDateStr();

  const [vehicles, setVehicles] = useState<FleetVehicle[]>(loadFleetVehicles);
  const [maintenance] = useState(() => loadFleetMaintenance());
  const [documents] = useState(() => loadFleetDocuments());

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | FleetVehicleType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | FleetVehicleStatus>(
    'ALL'
  );
  const [fuelFilter, setFuelFilter] = useState<'ALL' | FleetFuelType>('ALL');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<FleetVehicle | null>(null);
  const [form, setForm] = useState<VehicleFormState>(emptyForm);
  const [formError, setFormError] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [viewing, setViewing] = useState<FleetVehicle | null>(null);
  const [retiring, setRetiring] = useState<FleetVehicle | null>(null);
  const [retireAcknowledged, setRetireAcknowledged] = useState(false);

  const showSuccess = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 5000);
  };

  const summary = useMemo(() => {
    return {
      total: vehicles.length,
      available: vehicles.filter((v) => v.status === 'Available').length,
      inUse: vehicles.filter((v) => v.status === 'In Use').length,
      underMaintenance: vehicles.filter(
        (v) => v.status === 'Under Maintenance'
      ).length,
      outOfService: vehicles.filter((v) => v.status === 'Out of Service')
        .length,
      retired: vehicles.filter((v) => v.status === 'Retired').length,
    };
  }, [vehicles]);

  const hasActiveFilters =
    search.trim() !== '' ||
    typeFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    fuelFilter !== 'ALL';

  const clearFilters = () => {
    setSearch('');
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setFuelFilter('ALL');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (typeFilter !== 'ALL' && v.vehicleType !== typeFilter) return false;
      if (statusFilter !== 'ALL' && v.status !== statusFilter) return false;
      if (fuelFilter !== 'ALL' && v.fuelType !== fuelFilter) return false;
      if (!q) return true;
      return (
        v.registrationNumber.toLowerCase().includes(q) ||
        v.name.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q) ||
        v.manufacturer.toLowerCase().includes(q)
      );
    });
  }, [vehicles, search, typeFilter, statusFilter, fuelFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError('');
    setIsFormOpen(true);
  };

  const openEdit = (v: FleetVehicle) => {
    setEditing(v);
    setForm({
      registrationNumber: v.registrationNumber,
      name: v.name,
      model: v.model,
      vehicleType: v.vehicleType,
      manufacturer: v.manufacturer,
      manufacturingYear: String(v.manufacturingYear),
      fuelType: v.fuelType,
      transmission: v.transmission,
      purchaseDate: v.purchaseDate,
      odometerReading: String(v.odometerReading),
      status: v.status,
      insuranceProvider: v.insuranceProvider || '',
      insuranceExpiryDate: v.insuranceExpiryDate,
      lastServiceDate: v.lastServiceDate,
      nextServiceDate: v.nextServiceDate,
      notes: v.notes,
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const regDisplay = form.registrationNumber.trim().toUpperCase().replace(/\s+/g, ' ');
    const regKey = normalizeRegKey(regDisplay);
    const name = form.name.trim();
    const model = form.model.trim();
    const manufacturer = form.manufacturer.trim();
    const year = Number(form.manufacturingYear);
    const odometer = Number(form.odometerReading);
    const maxYear = new Date().getFullYear() + 1;

    if (!regDisplay) {
      setFormError('Registration number is required.');
      return;
    }

    if (!name || !model || !manufacturer) {
      setFormError('Vehicle name, model, and manufacturer are required.');
      return;
    }

    const duplicate = vehicles.some(
      (v) => v.id !== editing?.id && normalizeRegKey(v.registrationNumber) === regKey
    );
    if (duplicate) {
      setFormError(
        `Registration number "${regDisplay}" already exists (checked ignoring spaces and case).`
      );
      return;
    }

    if (Number.isNaN(year) || year < 1990 || year > maxYear) {
      setFormError(`Manufacturing year must be between 1990 and ${maxYear}.`);
      return;
    }

    if (Number.isNaN(odometer) || odometer < 0) {
      setFormError('Odometer reading cannot be negative.');
      return;
    }

    if (
      !form.purchaseDate ||
      !form.insuranceExpiryDate ||
      !form.lastServiceDate ||
      !form.nextServiceDate
    ) {
      setFormError(
        'Purchase date, insurance expiry date, last service date, and next service date are required.'
      );
      return;
    }

    if (form.nextServiceDate < form.lastServiceDate) {
      setFormError('Next service date cannot be earlier than last service date.');
      return;
    }

    let nextList: FleetVehicle[];
    if (editing) {
      nextList = vehicles.map((v) =>
        v.id === editing.id
          ? {
              ...v,
              registrationNumber: regDisplay,
              name,
              model,
              vehicleType: form.vehicleType,
              manufacturer,
              manufacturingYear: year,
              fuelType: form.fuelType,
              transmission: form.transmission,
              purchaseDate: form.purchaseDate,
              odometerReading: odometer,
              status: form.status,
              insuranceProvider: form.insuranceProvider.trim() || undefined,
              insuranceExpiryDate: form.insuranceExpiryDate,
              lastServiceDate: form.lastServiceDate,
              nextServiceDate: form.nextServiceDate,
              notes: form.notes.trim(),
            }
          : v
      );
      showSuccess(`Vehicle ${regDisplay} updated in local state.`);
    } else {
      const created: FleetVehicle = {
        id: `VEH-${400 + vehicles.length + 1}`,
        registrationNumber: regDisplay,
        name,
        model,
        vehicleType: form.vehicleType,
        manufacturer,
        manufacturingYear: year,
        fuelType: form.fuelType,
        transmission: form.transmission,
        purchaseDate: form.purchaseDate,
        odometerReading: odometer,
        status: form.status,
        insuranceProvider: form.insuranceProvider.trim() || undefined,
        insuranceExpiryDate: form.insuranceExpiryDate,
        lastServiceDate: form.lastServiceDate,
        nextServiceDate: form.nextServiceDate,
        notes: form.notes.trim(),
      };
      nextList = [created, ...vehicles];
      showSuccess(`Vehicle ${regDisplay} added to local state.`);
    }

    saveFleetVehicles(nextList);
    setVehicles(nextList);
    setIsFormOpen(false);
  };

  const retiringFutureBookings = useMemo(() => {
    if (!retiring) return [];
    return MOCK_BOOKINGS.filter(
      (b) =>
        (b.status === 'Scheduled' || b.status === 'Rescheduled') &&
        b.date >= today &&
        b.vehicleLabel.includes(retiring.registrationNumber)
    );
  }, [retiring, today]);

  const handleConfirmRetire = () => {
    if (!retiring) return;
    if (retiringFutureBookings.length > 0 && !retireAcknowledged) return;
    const nextList = vehicles.map((v) =>
      v.id === retiring.id ? { ...v, status: 'Retired' as const } : v
    );
    saveFleetVehicles(nextList);
    setVehicles(nextList);
    showSuccess(
      `${retiring.model} (${retiring.registrationNumber}) retired. Historical records preserved.`
    );
    setRetiring(null);
    setRetireAcknowledged(false);
  };

  const viewingBookings = useMemo(() => {
    if (!viewing) return [];
    return MOCK_BOOKINGS.filter((b) =>
      b.vehicleLabel.includes(viewing.registrationNumber)
    );
  }, [viewing]);

  const viewingMaintenance = useMemo(() => {
    if (!viewing) return [];
    return maintenance.filter((m) => m.vehicleId === viewing.id);
  }, [viewing, maintenance]);

  const viewingDocuments = useMemo(() => {
    if (!viewing) return [];
    return documents.filter((d) => d.vehicleId === viewing.id);
  }, [viewing, documents]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Vehicle Management"
        description="Manage registered driving school vehicles, vehicle details and operational status."
        actions={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-xl bg-[#B46A72] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9C565E] transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="h-4 w-4" />
            Add Vehicle
          </button>
        }
      />

      {toastMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMessage} (Mock frontend state — not persisted to a database)</span>
        </div>
      )}

      {/* 6 Summary Cards */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="flex items-center gap-3 rounded-2xl border border-[#B46A72]/20 bg-[#F7C8D3]/30 p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#B46A72]">
            <Car className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-[#2D3A47]/80">
              Total Vehicles
            </div>
            <div className="text-xl font-bold text-[#2D3A47]">
              {summary.total}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[#A8B58A]/40 bg-[#A8B58A]/20 p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-[#2D3A47]/80">
              Available
            </div>
            <div className="text-xl font-bold text-[#2D3A47]">
              {summary.available}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[#A9B7C6]/45 bg-[#A9B7C6]/25 p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#2D3A47]">
            <Calendar className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-[#2D3A47]/80">
              In Use
            </div>
            <div className="text-xl font-bold text-[#2D3A47]">
              {summary.inUse}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-amber-300/60 bg-amber-100/55 p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-amber-700">
            <Wrench className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-[#2D3A47]/80">
              Under Maintenance
            </div>
            <div className="text-xl font-bold text-[#2D3A47]">
              {summary.underMaintenance}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[#A9B7C6]/45 bg-[#A9B7C6]/20 p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#2D3A47]">
            <XCircle className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-[#2D3A47]/80">
              Out of Service
            </div>
            <div className="text-xl font-bold text-[#2D3A47]">
              {summary.outOfService}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-slate-300/70 bg-slate-100 p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-slate-600">
            <Archive className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-[#2D3A47]/80">
              Retired
            </div>
            <div className="text-xl font-bold text-[#2D3A47]">
              {summary.retired}
            </div>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#2D3A47]/12 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2D3A47]/55" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by registration number, vehicle name, model or manufacturer..."
            className="w-full rounded-xl border border-[#2D3A47]/15 bg-[#FFF7E6]/45 py-2.5 pl-10 pr-4 text-sm text-[#2D3A47] placeholder-[#2D3A47]/55 focus:border-[#B46A72] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as 'ALL' | FleetVehicleType)
            }
            aria-label="Filter by vehicle type"
            className="rounded-xl border border-[#2D3A47]/15 bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
          >
            <option value="ALL">All Types</option>
            <option value="Car">Car</option>
            <option value="Two-Wheeler">Two-Wheeler</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | FleetVehicleStatus)
            }
            aria-label="Filter by vehicle status"
            className="rounded-xl border border-[#2D3A47]/15 bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Available">Available</option>
            <option value="In Use">In Use</option>
            <option value="Under Maintenance">Under Maintenance</option>
            <option value="Out of Service">Out of Service</option>
            <option value="Retired">Retired</option>
          </select>

          <select
            value={fuelFilter}
            onChange={(e) =>
              setFuelFilter(e.target.value as 'ALL' | FleetFuelType)
            }
            aria-label="Filter by fuel type"
            className="rounded-xl border border-[#2D3A47]/15 bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
          >
            <option value="ALL">All Fuels</option>
            <option value="Petrol">Petrol</option>
            <option value="Diesel">Diesel</option>
            <option value="Electric">Electric</option>
            <option value="CNG">CNG</option>
            <option value="Hybrid">Hybrid</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#B46A72]/30 bg-[#FFF7E6] px-3 py-2 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#B46A72]" />
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* 10-Column Responsive Vehicle Table */}
      <div className="overflow-hidden rounded-2xl border border-[#2D3A47]/12 bg-white shadow-xs">
        <div className="no-scrollbar overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#2D3A47]/10 bg-[#FFF7E6] text-xs font-bold uppercase tracking-wider text-[#2D3A47]">
              <tr>
                <th className="px-4 py-3.5">Vehicle</th>
                <th className="px-4 py-3.5">Registration Number</th>
                <th className="px-4 py-3.5">Type</th>
                <th className="px-4 py-3.5">Manufacturer</th>
                <th className="px-4 py-3.5">Fuel Type</th>
                <th className="px-4 py-3.5">Transmission</th>
                <th className="px-4 py-3.5">Year</th>
                <th className="px-4 py-3.5">Current Odometer</th>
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
                    No vehicles match your search or filters.
                  </td>
                </tr>
              ) : (
                filtered.map((v) => (
                  <tr
                    key={v.id}
                    className="hover:bg-[#FFF7E6]/45 transition-colors"
                  >
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-[#2D3A47]">
                        {v.name}
                      </div>
                      <div className="text-xs text-[#2D3A47]/70">{v.model}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-block rounded-md border border-[#B46A72]/35 bg-[#FFF7E6] px-2 py-0.5 font-mono text-xs font-bold text-[#2D3A47]">
                        {v.registrationNumber}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <VehicleTypeBadge type={v.vehicleType} />
                    </td>
                    <td className="px-4 py-3.5 text-[#2D3A47]">
                      {v.manufacturer}
                    </td>
                    <td className="px-4 py-3.5 text-[#2D3A47]">{v.fuelType}</td>
                    <td className="px-4 py-3.5 text-[#2D3A47]">
                      {v.transmission}
                    </td>
                    <td className="px-4 py-3.5 text-[#2D3A47]">
                      {v.manufacturingYear}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-[#2D3A47]">
                      {v.odometerReading.toLocaleString()} km
                    </td>
                    <td className="px-4 py-3.5">
                      <VehicleStatusBadge status={v.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewing(v)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#2D3A47]/15 bg-white px-2.5 py-1 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(v)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#2D3A47]/15 bg-white px-2.5 py-1 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        {v.status !== 'Retired' && (
                          <button
                            type="button"
                            onClick={() => {
                              setRetiring(v);
                              setRetireAcknowledged(false);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                          >
                            <Archive className="h-3.5 w-3.5" />
                            Retire
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Vehicle Modal */}
      <Modal
        isOpen={isFormOpen}
        title={editing ? `Edit ${editing.name}` : 'Add Vehicle'}
        subtitle="Complete basic info, specifications, insurance, and service details."
        onClose={() => setIsFormOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {formError}
            </div>
          )}

          {/* Basic Information */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#B46A72] mb-2.5">
              Basic Information
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Registration Number *
                </label>
                <input
                  required
                  type="text"
                  value={form.registrationNumber}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, registrationNumber: e.target.value }))
                  }
                  placeholder="e.g. TN 36 BV 5775"
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Vehicle Name *
                </label>
                <input
                  required
                  type="text"
                  value={form.name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="e.g. Honda Civic"
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Model *
                </label>
                <input
                  required
                  type="text"
                  value={form.model}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, model: e.target.value }))
                  }
                  placeholder="e.g. Civic VTi (Dual Control)"
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Vehicle Type *
                </label>
                <select
                  value={form.vehicleType}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      vehicleType: e.target.value as FleetVehicleType,
                    }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                >
                  <option value="Car">Car</option>
                  <option value="Two-Wheeler">Two-Wheeler</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Manufacturer *
                </label>
                <input
                  required
                  type="text"
                  value={form.manufacturer}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, manufacturer: e.target.value }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Manufacturing Year *
                </label>
                <input
                  required
                  type="number"
                  min={1990}
                  max={new Date().getFullYear() + 1}
                  value={form.manufacturingYear}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, manufacturingYear: e.target.value }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Specifications */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#B46A72] mb-2.5">
              Vehicle Specifications
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Fuel Type
                </label>
                <select
                  value={form.fuelType}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      fuelType: e.target.value as FleetFuelType,
                    }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                >
                  <option value="Petrol">Petrol</option>
                  <option value="Diesel">Diesel</option>
                  <option value="Electric">Electric</option>
                  <option value="CNG">CNG</option>
                  <option value="Hybrid">Hybrid</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Transmission Type
                </label>
                <select
                  value={form.transmission}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      transmission: e.target.value as FleetTransmissionType,
                    }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                >
                  <option value="Manual">Manual</option>
                  <option value="Automatic">Automatic</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Current Odometer (km) *
                </label>
                <input
                  required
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

          {/* Purchase, Insurance & Service */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#B46A72] mb-2.5">
              Purchase, Insurance &amp; Service
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Purchase Date *
                </label>
                <input
                  required
                  type="date"
                  value={form.purchaseDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, purchaseDate: e.target.value }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Vehicle Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      status: e.target.value as FleetVehicleStatus,
                    }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                >
                  <option value="Available">Available</option>
                  <option value="In Use">In Use</option>
                  <option value="Under Maintenance">Under Maintenance</option>
                  <option value="Out of Service">Out of Service</option>
                  <option value="Retired">Retired</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Insurance Provider
                </label>
                <input
                  type="text"
                  value={form.insuranceProvider}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, insuranceProvider: e.target.value }))
                  }
                  placeholder="e.g. HDFC ERGO / New India"
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Insurance Expiry Date *
                </label>
                <input
                  required
                  type="date"
                  value={form.insuranceExpiryDate}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      insuranceExpiryDate: e.target.value,
                    }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Last Service Date *
                </label>
                <input
                  required
                  type="date"
                  value={form.lastServiceDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, lastServiceDate: e.target.value }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Next Service Date *
                </label>
                <input
                  required
                  type="date"
                  value={form.nextServiceDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, nextServiceDate: e.target.value }))
                  }
                  className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2D3A47]">
              Additional Notes
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) =>
                setForm((p) => ({ ...p, notes: e.target.value }))
              }
              className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-[#2D3A47] hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#B46A72] px-4 py-2 text-sm font-semibold text-white hover:bg-[#9C565E] cursor-pointer"
            >
              Save Vehicle
            </button>
          </div>
        </form>
      </Modal>

      {/* View Vehicle Profile Modal */}
      <Modal
        isOpen={Boolean(viewing)}
        title={viewing ? `${viewing.name} (${viewing.registrationNumber})` : ''}
        subtitle={
          viewing
            ? `${viewing.manufacturer} · ${viewing.model} · ${viewing.manufacturingYear}`
            : undefined
        }
        onClose={() => setViewing(null)}
        maxWidthClass="max-w-3xl"
      >
        {viewing && (
          <div className="space-y-4 text-sm text-[#2D3A47]">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-3.5 space-y-1 text-xs">
                <div className="font-bold uppercase text-[#B46A72]">
                  Vehicle Information
                </div>
                <div>
                  <strong>Name &amp; Model:</strong> {viewing.name} ·{' '}
                  {viewing.model}
                </div>
                <div>
                  <strong>Registration:</strong> {viewing.registrationNumber}
                </div>
                <div>
                  <strong>Type &amp; Manufacturer:</strong>{' '}
                  {viewing.vehicleType} · {viewing.manufacturer} (
                  {viewing.manufacturingYear})
                </div>
              </div>

              <div className="rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-3.5 space-y-1 text-xs">
                <div className="font-bold uppercase text-[#B46A72]">
                  Specifications
                </div>
                <div>
                  <strong>Fuel Type:</strong> {viewing.fuelType}
                </div>
                <div>
                  <strong>Transmission:</strong> {viewing.transmission}
                </div>
                <div>
                  <strong>Current Odometer:</strong>{' '}
                  {viewing.odometerReading.toLocaleString()} km
                </div>
              </div>

              <div className="rounded-xl border border-[#2D3A47]/12 bg-white p-3.5 space-y-1 text-xs">
                <div className="font-bold uppercase text-[#B46A72]">
                  Purchase &amp; Status
                </div>
                <div>
                  <strong>Purchase Date:</strong> {viewing.purchaseDate}
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <strong>Status:</strong>
                  <VehicleStatusBadge status={viewing.status} />
                </div>
              </div>

              <div className="rounded-xl border border-[#2D3A47]/12 bg-white p-3.5 space-y-1 text-xs">
                <div className="font-bold uppercase text-[#B46A72]">
                  Insurance &amp; Service
                </div>
                <div>
                  <strong>Insurance:</strong>{' '}
                  {viewing.insuranceProvider || 'Configured Policy'} (Exp:{' '}
                  {viewing.insuranceExpiryDate})
                </div>
                <div>
                  <strong>Last Service:</strong> {viewing.lastServiceDate} ·{' '}
                  <strong>Next:</strong> {viewing.nextServiceDate}
                </div>
              </div>
            </div>

            {viewing.notes && (
              <div className="rounded-xl border border-[#2D3A47]/10 bg-[#FFF7E6]/40 p-3 text-xs">
                <strong>Additional Notes:</strong> {viewing.notes}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="rounded-xl border border-[#2D3A47]/12 p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase text-[#2D3A47]/75">
                    Documents ({viewingDocuments.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setViewing(null);
                      navigate('/fleet/documents');
                    }}
                    className="text-xs font-semibold text-[#B46A72] hover:underline cursor-pointer"
                  >
                    Open Document Tracking
                  </button>
                </div>
                {viewingDocuments.length === 0 ? (
                  <p className="text-xs text-[#2D3A47]/65">
                    No documents recorded.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {viewingDocuments.map((d) => {
                      const val = getDocumentValidity(d.expiryDate);
                      return (
                        <div
                          key={d.id}
                          className="flex items-center justify-between text-xs"
                        >
                          <span className="truncate">{d.documentType}</span>
                          <DocumentValidityBadge
                            status={val.status}
                            label={val.warningLabel}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#2D3A47]/12 p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase text-[#2D3A47]/75">
                    Maintenance ({viewingMaintenance.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setViewing(null);
                      navigate('/fleet/maintenance');
                    }}
                    className="text-xs font-semibold text-[#B46A72] hover:underline cursor-pointer"
                  >
                    Open Maintenance
                  </button>
                </div>
                {viewingMaintenance.length === 0 ? (
                  <p className="text-xs text-[#2D3A47]/65">
                    No maintenance history.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {viewingMaintenance.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="truncate">
                          {m.maintenanceType} ({m.serviceDate})
                        </span>
                        <MaintenanceStatusBadge status={m.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[#2D3A47]/12 p-3.5">
              <div className="text-xs font-bold uppercase text-[#2D3A47]/75 mb-2">
                Related Bookings ({viewingBookings.length})
              </div>
              {viewingBookings.length === 0 ? (
                <p className="text-xs text-[#2D3A47]/65">
                  No mock bookings linked to {viewing.registrationNumber}.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {viewingBookings.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between text-xs"
                    >
                      <span>
                        {b.id} · {b.learnerName} ({b.date} {b.time})
                      </span>
                      <span className="font-semibold">{b.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Retire Confirmation Modal */}
      <Modal
        isOpen={Boolean(retiring)}
        title="Retire Vehicle"
        onClose={() => {
          setRetiring(null);
          setRetireAcknowledged(false);
        }}
      >
        {retiring && (
          <div className="space-y-4 text-sm text-[#2D3A47]">
            <p>
              Retire{' '}
              <span className="font-bold">
                {retiring.name} ({retiring.registrationNumber})
              </span>
              ? Historical bookings, maintenance logs, and documents will be
              preserved, and the vehicle will no longer be eligible for new
              bookings.
            </p>

            {retiringFutureBookings.length > 0 && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-2">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-amber-700" />
                  Conflicting Future Bookings ({retiringFutureBookings.length})
                </div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {retiringFutureBookings.map((b) => (
                    <li key={b.id}>
                      {b.id} — {b.learnerName} on {b.date} at {b.time}
                    </li>
                  ))}
                </ul>
                <label className="flex items-center gap-2 pt-1 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={retireAcknowledged}
                    onChange={(e) => setRetireAcknowledged(e.target.checked)}
                    className="rounded border-amber-400"
                  />
                  I have reviewed these future bookings and want to retire this
                  vehicle.
                </label>
              </div>
            )}

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setRetiring(null);
                  setRetireAcknowledged(false);
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-[#2D3A47] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  retiringFutureBookings.length > 0 && !retireAcknowledged
                }
                onClick={handleConfirmRetire}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Confirm Retire
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
