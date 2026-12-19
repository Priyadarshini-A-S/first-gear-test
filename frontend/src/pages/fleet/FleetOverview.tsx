import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarDays,
  Car,
  CheckCircle2,
  Eye,
  ExternalLink,
  FileText,
  MapPin,
  Navigation,
  Pencil,
  Plus,
  Search,
  Wrench,
} from 'lucide-react';
import Modal from '../../components/common/Modal';
import {
  VehicleStatusBadge,
  VehicleTypeBadge,
} from '../../components/fleet/FleetBadges';
import {
  daysBetweenDates,
  getDocumentValidity,
  getTodayDateStr,
  loadFleetDocuments,
  loadFleetMaintenance,
  loadFleetVehicles,
  saveFleetVehicles,
} from '../../data/fleetStore';
import {
  LIVE_GPS_EVENT,
  loadAllLiveGps,
} from '../../data/liveGpsService';
import type { LiveGpsEntry } from '../../data/liveGpsService';
import type {
  FleetFuelType,
  FleetTransmissionType,
  FleetVehicle,
  FleetVehicleStatus,
  FleetVehicleType,
} from '../../types/fleet';

export default function FleetOverview() {
  const navigate = useNavigate();
  const today = getTodayDateStr();

  const [vehicles, setVehicles] = useState(() => loadFleetVehicles());
  const [maintenance] = useState(() => loadFleetMaintenance());
  const [documents] = useState(() => loadFleetDocuments());
  const [viewingVehicle, setViewingVehicle] = useState<FleetVehicle | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<FleetVehicle | null>(null);
  const [formReg, setFormReg] = useState('');
  const [formName, setFormName] = useState('');
  const [formModel, setFormModel] = useState('');
  const [formType, setFormType] = useState<FleetVehicleType>('Car');
  const [formManufacturer, setFormManufacturer] = useState('');
  const [formFuel, setFormFuel] = useState<FleetFuelType>('Petrol');
  const [formTransmission, setFormTransmission] = useState<FleetTransmissionType>('Manual');
  const [formStatus, setFormStatus] = useState<FleetVehicleStatus>('Available');
  const [formNextService, setFormNextService] = useState(today);
  const [formError, setFormError] = useState('');

  const openAddVehicle = () => {
    setEditingVehicle(null);
    setFormReg('');
    setFormName('');
    setFormModel('');
    setFormType('Car');
    setFormManufacturer('');
    setFormFuel('Petrol');
    setFormTransmission('Manual');
    setFormStatus('Available');
    setFormNextService(today);
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditVehicle = (v: FleetVehicle) => {
    setEditingVehicle(v);
    setFormReg(v.registrationNumber);
    setFormName(v.name);
    setFormModel(v.model);
    setFormType(v.vehicleType);
    setFormManufacturer(v.manufacturer);
    setFormFuel(v.fuelType);
    setFormTransmission(v.transmission);
    setFormStatus(v.status);
    setFormNextService(v.nextServiceDate);
    setFormError('');
    setIsFormOpen(true);
  };

  const handleSaveVehicle = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const reg = formReg.trim().toUpperCase().replace(/\s+/g, ' ');
    if (!reg || !formModel.trim() || !formManufacturer.trim()) {
      setFormError('Registration number, model, and manufacturer are required.');
      return;
    }
    const dup = vehicles.some(
      (v) =>
        v.id !== editingVehicle?.id &&
        v.registrationNumber.trim().toUpperCase().replace(/\s+/g, '') ===
          reg.replace(/\s+/g, '')
    );
    if (dup) {
      setFormError(`Registration number "${reg}" already exists.`);
      return;
    }
    const nextList: FleetVehicle[] = editingVehicle
      ? vehicles.map((v) =>
          v.id === editingVehicle.id
            ? {
                ...v,
                registrationNumber: reg,
                name: formName.trim() || formModel.trim(),
                model: formModel.trim(),
                vehicleType: formType,
                manufacturer: formManufacturer.trim(),
                fuelType: formFuel,
                transmission: formTransmission,
                status: formStatus,
                nextServiceDate: formNextService || v.nextServiceDate,
              }
            : v
        )
      : [
          {
            id: `VEH-${400 + vehicles.length + 1}`,
            registrationNumber: reg,
            name: formName.trim() || formModel.trim(),
            model: formModel.trim(),
            vehicleType: formType,
            manufacturer: formManufacturer.trim(),
            manufacturingYear: new Date().getFullYear(),
            fuelType: formFuel,
            transmission: formTransmission,
            purchaseDate: today,
            odometerReading: 0,
            status: formStatus,
            insuranceExpiryDate: today,
            lastServiceDate: today,
            nextServiceDate: formNextService || today,
            liveLocation: 'Main Training Yard',
            notes: '',
          },
          ...vehicles,
        ];
    saveFleetVehicles(nextList);
    setVehicles(nextList);
    setIsFormOpen(false);
  };
  const [liveGpsMap, setLiveGpsMap] = useState<Record<string, LiveGpsEntry>>(
    () => loadAllLiveGps()
  );

  useEffect(() => {
    const refresh = () => setLiveGpsMap(loadAllLiveGps());
    window.addEventListener('storage', refresh);
    window.addEventListener(LIVE_GPS_EVENT, refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener(LIVE_GPS_EVENT, refresh);
    };
  }, []);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | FleetVehicleType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | FleetVehicleStatus>(
    'ALL'
  );
  const [selectedMapVehicleId, setSelectedMapVehicleId] = useState<
    string | null
  >(null);

  const selectedMapVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedMapVehicleId) || null,
    [vehicles, selectedMapVehicleId]
  );

  const stats = useMemo(() => {
    const total = vehicles.length;
    const available = vehicles.filter((v) => v.status === 'Available').length;
    const inUse = vehicles.filter((v) => v.status === 'In Use').length;
    const underMaint = vehicles.filter(
      (v) => v.status === 'Under Maintenance'
    ).length;
    const outOrRetired = vehicles.filter(
      (v) => v.status === 'Out of Service' || v.status === 'Retired'
    ).length;

    const upcomingServicing = vehicles.filter((v) => {
      const diff = daysBetweenDates(today, v.nextServiceDate);
      return diff >= 0 && diff <= 30 && v.status !== 'Retired';
    }).length;

    const overdueServicing = vehicles.filter((v) => {
      const diff = daysBetweenDates(today, v.nextServiceDate);
      return diff < 0 && v.status !== 'Retired';
    }).length;

    const docsNearExpiry = documents.filter((d) => {
      const v = getDocumentValidity(d.expiryDate, today);
      return v.status === 'Expiring Soon' || v.status === 'Expired';
    }).length;

    return {
      total,
      available,
      inUse,
      underMaint,
      outOrRetired,
      upcomingServicing,
      overdueServicing,
      docsNearExpiry,
    };
  }, [vehicles, maintenance, documents, today]);

  const donutSegments = useMemo(() => {
    const total = Math.max(stats.total, 1);
    const items = [
      {
        label: 'Available',
        count: stats.available,
        pct: Math.round((stats.available / total) * 100),
        color: '#A8B58A',
      },
      {
        label: 'In Use (Lessons)',
        count: stats.inUse,
        pct: Math.round((stats.inUse / total) * 100),
        color: '#A9B7C6',
      },
      {
        label: 'Under Maintenance',
        count: stats.underMaint,
        pct: Math.round((stats.underMaint / total) * 100),
        color: '#F7C8D3',
      },
      {
        label: 'Out of Service / Retired',
        count: stats.outOrRetired,
        pct: Math.round((stats.outOrRetired / total) * 100),
        color: '#D5D8DC',
      },
    ];
    return items;
  }, [stats]);

  // SVG Donut calculation
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  const alerts = useMemo(() => {
    const list: Array<{
      id: string;
      message: string;
      tone: 'rose' | 'amber' | 'sky';
      actionLabel: string;
      path: string;
      icon: 'doc' | 'maint' | 'service';
    }> = [];

    if (stats.docsNearExpiry > 0) {
      list.push({
        id: 'alert-docs',
        message: `${stats.docsNearExpiry} vehicle document(s) are expired or expiring within 30 days.`,
        tone: 'rose',
        actionLabel: 'Review',
        path: '/fleet/documents',
        icon: 'doc',
      });
    }
    if (stats.underMaint > 0) {
      list.push({
        id: 'alert-maint',
        message: `${stats.underMaint} vehicle(s) are currently under maintenance.`,
        tone: 'amber',
        actionLabel: 'View',
        path: '/fleet/maintenance',
        icon: 'maint',
      });
    }
    if (stats.upcomingServicing > 0) {
      list.push({
        id: 'alert-upcoming',
        message: `${stats.upcomingServicing} vehicle(s) are due for servicing within 30 days.`,
        tone: 'sky',
        actionLabel: 'Schedule',
        path: '/fleet/maintenance',
        icon: 'service',
      });
    }
    if (stats.overdueServicing > 0) {
      list.push({
        id: 'alert-overdue',
        message: `${stats.overdueServicing} servicing record(s) are overdue.`,
        tone: 'rose',
        actionLabel: 'Resolve',
        path: '/fleet/maintenance',
        icon: 'maint',
      });
    }
    return list;
  }, [stats]);

  const filteredVehicles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (typeFilter !== 'ALL' && v.vehicleType !== typeFilter) return false;
      if (statusFilter !== 'ALL' && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.registrationNumber.toLowerCase().includes(q) ||
        v.name.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q)
      );
    });
  }, [vehicles, search, typeFilter, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#2D3A47] sm:text-[28px]">
            Fleet Management – Vehicle Overview
          </h1>
          <p className="mt-1 text-sm text-[#2D3A47]/80">
            Manage vehicles, maintenance, documents and availability for driving
            lessons.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/bookings')}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-[#B46A72] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#9C565E] transition-colors cursor-pointer"
        >
          <CalendarDays className="h-4 w-4" />
          Manage Bookings
        </button>
      </div>

      {/* 6 Summary Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="flex items-center gap-3.5 rounded-2xl border border-[#B46A72]/20 bg-[#F7C8D3]/30 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#B46A72]">
            <Car className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/80">
              Total Vehicles
            </div>
            <div className="text-2xl font-bold text-[#2D3A47]">
              {stats.total}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-[#A8B58A]/35 bg-[#A8B58A]/20 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/80 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/80">
              Available
            </div>
            <div className="text-2xl font-bold text-[#2D3A47]">
              {stats.available}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-[#A9B7C6]/45 bg-[#A9B7C6]/25 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#2D3A47]">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/80">In Use</div>
            <div className="text-2xl font-bold text-[#2D3A47]">
              {stats.inUse}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-[#B46A72]/20 bg-[#F7C8D3]/35 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#B46A72]">
            <Wrench className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/80">
              Under Maintenance
            </div>
            <div className="text-2xl font-bold text-[#2D3A47]">
              {stats.underMaint}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-[#A9B7C6]/45 bg-[#A9B7C6]/25 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#2D3A47]">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/80">
              Upcoming Servicing
            </div>
            <div className="text-2xl font-bold text-[#2D3A47]">
              {stats.upcomingServicing}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-amber-300/60 bg-amber-100/55 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#B46A72]">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/80">
              Documents Near Expiry
            </div>
            <div className="text-2xl font-bold text-[#2D3A47]">
              {stats.docsNearExpiry}
            </div>
          </div>
        </div>
      </div>

      {/* Availability Donut & Alerts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Vehicle Availability Card */}
        <div className="lg:col-span-5 rounded-2xl border border-[#2D3A47]/12 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <Car className="h-5 w-5 text-[#B46A72]" />
            <h2 className="text-base font-bold text-[#2D3A47]">
              Vehicle Availability (Today)
            </h2>
          </div>

          <div className="flex flex-col items-center gap-5 sm:flex-row">
            <div className="relative h-36 w-36 shrink-0">
              <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="transparent"
                  stroke="#F3F4F6"
                  strokeWidth="16"
                />
                {donutSegments.map((seg) => {
                  const len =
                    (seg.count / Math.max(stats.total, 1)) * circumference;
                  const dashArray = `${len} ${circumference - len}`;
                  const dashOffset = -cumulativeOffset;
                  cumulativeOffset += len;
                  if (seg.count === 0) return null;
                  return (
                    <circle
                      key={seg.label}
                      cx="55"
                      cy="55"
                      r={radius}
                      fill="transparent"
                      stroke={seg.color}
                      strokeWidth="16"
                      strokeDasharray={dashArray}
                      strokeDashoffset={dashOffset}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold text-[#2D3A47]">
                  {stats.total}
                </span>
                <span className="text-[11px] font-medium text-[#2D3A47]/70">
                  Vehicles
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5">
              {donutSegments.map((seg) => (
                <div
                  key={seg.label}
                  className="flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2 text-[#2D3A47]">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="text-xs font-medium">{seg.label}</span>
                  </div>
                  <span className="text-xs font-bold text-[#2D3A47]">
                    {seg.count} ({seg.pct}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Alerts & Reminders Card */}
        <div className="lg:col-span-7 rounded-2xl border border-[#2D3A47]/12 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-[#B46A72]" />
              <h2 className="text-base font-bold text-[#2D3A47]">
                Alerts &amp; Reminders
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/fleet/documents')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#B46A72] hover:underline cursor-pointer"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {alerts.length === 0 ? (
            <div className="rounded-xl border border-[#A8B58A]/35 bg-[#A8B58A]/15 p-6 text-center text-sm font-medium text-[#2D3A47]">
              All vehicles, servicing schedules, and documents are up to date.
            </div>
          ) : (
            <div className="space-y-2.5">
              {alerts.map((a) => {
                const bg =
                  a.tone === 'rose'
                    ? 'bg-[#F7C8D3]/35 border-[#B46A72]/25'
                    : a.tone === 'amber'
                    ? 'bg-amber-50 border-amber-200'
                    : 'bg-[#A9B7C6]/25 border-[#A9B7C6]/45';
                return (
                  <div
                    key={a.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${bg}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {a.icon === 'doc' ? (
                        <AlertTriangle className="h-4 w-4 shrink-0 text-[#B46A72]" />
                      ) : a.icon === 'maint' ? (
                        <Wrench className="h-4 w-4 shrink-0 text-amber-700" />
                      ) : (
                        <CalendarDays className="h-4 w-4 shrink-0 text-[#2D3A47]" />
                      )}
                      <span className="text-sm font-medium text-[#2D3A47] truncate">
                        {a.message}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate(a.path)}
                      className="shrink-0 rounded-lg border border-[#2D3A47]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
                    >
                      {a.actionLabel}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Vehicle List Section */}
      <div className="rounded-2xl border border-[#2D3A47]/12 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Car className="h-5 w-5 text-[#B46A72]" />
            <h2 className="text-base font-bold text-[#2D3A47]">Vehicle List</h2>
          </div>

          <button
            type="button"
            onClick={openAddVehicle}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-[#B46A72] px-4 py-2 text-sm font-semibold text-white hover:bg-[#9C565E] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Vehicle
          </button>
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2D3A47]/55" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by registration number, model or vehicle name..."
              className="w-full rounded-xl border border-[#2D3A47]/15 bg-[#FFF7E6]/45 py-2.5 pl-10 pr-4 text-sm text-[#2D3A47] placeholder-[#2D3A47]/55 focus:border-[#B46A72] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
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
          </div>
        </div>

        <div className="w-full overflow-hidden">
          <table className="w-full table-fixed text-left text-sm">
            <thead className="border-b border-[#2D3A47]/10 bg-[#FFF7E6]/70 text-[11px] font-bold uppercase tracking-wider text-[#2D3A47]/80">
              <tr>
                <th className="w-[23%] px-3 py-3">Vehicle &amp; Model</th>
                <th className="w-[10%] px-2.5 py-3">Type</th>
                <th className="w-[13%] px-2.5 py-3">Specs</th>
                <th className="w-[15%] px-2.5 py-3">Status</th>
                <th className="w-[17%] px-2.5 py-3">Live Location</th>
                <th className="w-[10%] px-2.5 py-3">Next Service</th>
                <th className="w-[12%] px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2D3A47]/10">
              {filteredVehicles.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-sm text-[#2D3A47]/70"
                  >
                    No vehicles match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredVehicles.map((v) => {
                  const gps =
                    liveGpsMap[
                      v.registrationNumber.trim().toUpperCase().replace(/\s+/g, ' ')
                    ];
                  const isLive = Boolean(gps?.active);
                  const locationLabel = isLive
                    ? `Live GPS · ${new Date(gps.updatedAt).toLocaleTimeString(
                        [],
                        { hour: '2-digit', minute: '2-digit' }
                      )}`
                    : v.liveLocation || 'Main Training Yard';
                  return (
                    <tr
                      key={v.id}
                      className="hover:bg-[#FFF7E6]/45 transition-colors"
                    >
                      <td className="px-3 py-3">
                        <div className="font-bold text-[#2D3A47] truncate">
                          {v.model}
                        </div>
                        <span className="mt-1 inline-block rounded-md border border-[#B46A72]/35 bg-[#FFF7E6] px-2 py-0.5 font-mono text-[12px] font-bold tracking-wide text-[#2D3A47]">
                          {v.registrationNumber}
                        </span>
                      </td>
                      <td className="px-2.5 py-3">
                        <VehicleTypeBadge type={v.vehicleType} />
                      </td>
                      <td className="px-2.5 py-3 text-xs text-[#2D3A47]">
                        <div className="font-semibold truncate">
                          {v.manufacturer}
                        </div>
                        <div className="text-[#2D3A47]/75 truncate">
                          {v.fuelType} · {v.transmission}
                        </div>
                      </td>
                      <td className="px-2.5 py-3">
                        <VehicleStatusBadge status={v.status} />
                      </td>
                      <td className="px-2.5 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedMapVehicleId(v.id)}
                          className={`inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2 py-1 text-left text-xs font-semibold cursor-pointer ${
                            isLive
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:border-emerald-500'
                              : 'border-[#2D3A47]/15 bg-[#FFF7E6]/70 text-[#2D3A47]/75 hover:border-[#B46A72]'
                          }`}
                          title="View live location on map"
                        >
                          {isLive ? (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-600 animate-pulse" />
                          ) : (
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#B46A72]" />
                          )}
                          <span className="truncate">{locationLabel}</span>
                        </button>
                      </td>
                      <td className="px-2.5 py-3 text-xs font-medium text-[#2D3A47]">
                        {v.nextServiceDate}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingVehicle(v)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2D3A47]/15 bg-white px-2 py-1 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditVehicle(v)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2D3A47]/15 bg-white px-2 py-1 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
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

      {/* Single-Vehicle Live Location Map Modal */}
      <Modal
        isOpen={Boolean(selectedMapVehicle)}
        title={
          selectedMapVehicle
            ? `${selectedMapVehicle.model} (${selectedMapVehicle.registrationNumber})`
            : 'Vehicle Live Location'
        }
        subtitle={(() => {
          if (!selectedMapVehicle) return undefined;
          const gps =
            liveGpsMap[
              selectedMapVehicle.registrationNumber
                .trim()
                .toUpperCase()
                .replace(/\s+/g, ' ')
            ];
          if (gps?.active) {
            return `Live GPS by ${gps.instructorName} · Accuracy ±${gps.accuracy}m`;
          }
          if (gps) {
            return `Last recorded GPS by ${gps.instructorName} at ${new Date(
              gps.updatedAt
            ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
          }
          return `Last Known Location: ${
            selectedMapVehicle.liveLocation || 'Main Training Yard'
          }`;
        })()}
        onClose={() => setSelectedMapVehicleId(null)}
        maxWidthClass="max-w-3xl"
      >
        {selectedMapVehicle && (() => {
          const gps =
            liveGpsMap[
              selectedMapVehicle.registrationNumber
                .trim()
                .toUpperCase()
                .replace(/\s+/g, ' ')
            ];

          const lat = gps?.lat ?? selectedMapVehicle.lat ?? 12.9716;
          const lng = gps?.lng ?? selectedMapVehicle.lng ?? 77.5946;
          const gmapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as
            | string
            | undefined;
          const embedSrc = gmapsKey
            ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(
                gmapsKey
              )}&q=${lat},${lng}&zoom=16`
            : `https://maps.google.com/maps?q=${lat},${lng}&z=16&output=embed`;
          const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

          return (
            <div className="space-y-4">
              <div className="flex justify-end">
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#B46A72] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9C565E] transition-colors"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  Directions in Google Maps
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="h-80 w-full overflow-hidden rounded-2xl border border-[#2D3A47]/15 bg-[#FFF7E6]">
                <iframe
                  title={`Live location map for ${selectedMapVehicle.registrationNumber}`}
                  src={embedSrc}
                  className="h-full w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* View Vehicle Modal */}
      <Modal
        isOpen={Boolean(viewingVehicle)}
        title={
          viewingVehicle
            ? `${viewingVehicle.model} (${viewingVehicle.registrationNumber})`
            : ''
        }
        onClose={() => setViewingVehicle(null)}
      >
        {viewingVehicle && (
          <div className="space-y-3 text-xs text-[#2D3A47]">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-4">
              <div>
                <strong>Type:</strong> {viewingVehicle.vehicleType}
              </div>
              <div>
                <strong>Manufacturer:</strong> {viewingVehicle.manufacturer}
              </div>
              <div>
                <strong>Fuel &amp; Trans:</strong> {viewingVehicle.fuelType} ·{' '}
                {viewingVehicle.transmission}
              </div>
              <div>
                <strong>Status:</strong>{' '}
                <VehicleStatusBadge status={viewingVehicle.status} />
              </div>
              <div>
                <strong>Next Service:</strong> {viewingVehicle.nextServiceDate}
              </div>
              <div>
                <strong>Odometer:</strong>{' '}
                {viewingVehicle.odometerReading.toLocaleString()} km
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Vehicle Modal */}
      <Modal
        isOpen={isFormOpen}
        title={editingVehicle ? `Edit ${editingVehicle.model}` : 'Add Vehicle'}
        onClose={() => setIsFormOpen(false)}
      >
        <form onSubmit={handleSaveVehicle} className="space-y-3.5 text-sm">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[#2D3A47]">
                Vehicle Number *
              </label>
              <input
                required
                type="text"
                value={formReg}
                onChange={(e) => setFormReg(e.target.value)}
                placeholder="e.g. TN 36 BV 5775"
                className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#2D3A47]">
                Model Name *
              </label>
              <input
                required
                type="text"
                value={formModel}
                onChange={(e) => setFormModel(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#2D3A47]">
                Manufacturer *
              </label>
              <input
                required
                type="text"
                value={formManufacturer}
                onChange={(e) => setFormManufacturer(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#2D3A47]">
                Type
              </label>
              <select
                value={formType}
                onChange={(e) =>
                  setFormType(e.target.value as FleetVehicleType)
                }
                className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              >
                <option value="Car">Car</option>
                <option value="Two-Wheeler">Two-Wheeler</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#2D3A47]">
                Fuel Type
              </label>
              <select
                value={formFuel}
                onChange={(e) =>
                  setFormFuel(e.target.value as FleetFuelType)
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
                Transmission
              </label>
              <select
                value={formTransmission}
                onChange={(e) =>
                  setFormTransmission(e.target.value as FleetTransmissionType)
                }
                className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              >
                <option value="Manual">Manual</option>
                <option value="Automatic">Automatic</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#2D3A47]">
                Status
              </label>
              <select
                value={formStatus}
                onChange={(e) =>
                  setFormStatus(e.target.value as FleetVehicleStatus)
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
                Next Service Date
              </label>
              <input
                type="date"
                value={formNextService}
                onChange={(e) => setFormNextService(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#2D3A47] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#B46A72] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9C565E] cursor-pointer"
            >
              Save Vehicle
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
