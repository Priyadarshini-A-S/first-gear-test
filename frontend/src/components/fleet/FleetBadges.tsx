import { Bike, Car } from 'lucide-react';
import type {
  DocumentValidityStatus,
  FleetVehicleStatus,
  FleetVehicleType,
  MaintenanceStatus,
} from '../../types/fleet';

export function VehicleTypeBadge({ type }: { type: FleetVehicleType }) {
  const isCar = type === 'Car';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border ${
        isCar
          ? 'bg-[#F7C8D3]/35 border-[#B46A72]/25 text-[#2D3A47]'
          : 'bg-[#FFF7E6] border-[#2D3A47]/15 text-[#2D3A47]'
      }`}
    >
      {isCar ? (
        <Car className="h-3.5 w-3.5 text-[#B46A72]" />
      ) : (
        <Bike className="h-3.5 w-3.5 text-[#B46A72]" />
      )}
      {type}
    </span>
  );
}

export function VehicleStatusBadge({ status }: { status: FleetVehicleStatus }) {
  const styles: Record<FleetVehicleStatus, string> = {
    Available: 'bg-[#A8B58A]/25 border-[#A8B58A]/50 text-[#2D3A47]',
    'In Use': 'bg-[#F7C8D3]/50 border-[#B46A72]/35 text-[#2D3A47]',
    'Under Maintenance': 'bg-amber-100/80 border-amber-300 text-amber-900',
    'Out of Service': 'bg-[#A9B7C6]/35 border-[#A9B7C6]/60 text-[#2D3A47]',
    Retired: 'bg-slate-200/80 border-slate-300 text-slate-700',
  };

  const dot: Record<FleetVehicleStatus, string> = {
    Available: 'bg-emerald-600',
    'In Use': 'bg-[#B46A72]',
    'Under Maintenance': 'bg-amber-600',
    'Out of Service': 'bg-slate-500',
    Retired: 'bg-slate-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot[status]}`} />
      {status}
    </span>
  );
}

export function MaintenanceStatusBadge({
  status,
}: {
  status: MaintenanceStatus;
}) {
  const styles: Record<MaintenanceStatus, string> = {
    Completed: 'bg-[#A8B58A]/25 border-[#A8B58A]/50 text-[#2D3A47]',
    'In Progress': 'bg-[#F7C8D3]/50 border-[#B46A72]/35 text-[#2D3A47]',
    Scheduled: 'bg-[#A9B7C6]/35 border-[#A9B7C6]/60 text-[#2D3A47]',
    Cancelled: 'bg-slate-200/80 border-slate-300 text-slate-700',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function DocumentValidityBadge({
  status,
  label,
}: {
  status: DocumentValidityStatus;
  label?: string;
}) {
  const styles: Record<DocumentValidityStatus, string> = {
    Valid: 'bg-[#A8B58A]/25 border-[#A8B58A]/50 text-[#2D3A47]',
    'Expiring Soon': 'bg-[#F7C8D3]/55 border-[#B46A72]/40 text-[#2D3A47]',
    Expired: 'bg-rose-100 border-rose-300 text-rose-800',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      {label || status}
    </span>
  );
}
