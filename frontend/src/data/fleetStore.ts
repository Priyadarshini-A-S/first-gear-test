import type {
  DocumentValidityStatus,
  FleetDocumentRecord,
  FleetMaintenanceRecord,
  FleetVehicle,
} from '../types/fleet';

const VEHICLES_KEY = 'firstgear_fleet_vehicles_v2';
const MAINTENANCE_KEY = 'firstgear_fleet_maintenance_v2';
const DOCUMENTS_KEY = 'firstgear_fleet_documents_v1';

export function getTodayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export function daysBetweenDates(fromIso: string, toIso: string): number {
  const from = new Date(`${fromIso}T00:00:00`).getTime();
  const to = new Date(`${toIso}T00:00:00`).getTime();
  if (Number.isNaN(from) || Number.isNaN(to)) return 999;
  return Math.ceil((to - from) / (1000 * 60 * 60 * 24));
}

function addDays(baseIso: string, days: number): string {
  const d = new Date(`${baseIso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function seedVehicles(): FleetVehicle[] {
  const today = getTodayDateStr();
  return [
    {
      id: 'VEH-401',
      registrationNumber: 'TN 36 BV 5775',
      name: 'Honda Civic',
      model: 'Civic VTi (Dual Control)',
      vehicleType: 'Car',
      manufacturer: 'Honda',
      manufacturingYear: 2023,
      fuelType: 'Petrol',
      transmission: 'Manual',
      purchaseDate: '2023-04-10',
      odometerReading: 28450,
      status: 'Available',
      insuranceExpiryDate: addDays(today, 180),
      lastServiceDate: addDays(today, -65),
      nextServiceDate: addDays(today, 25),
      liveLocation: 'Main Training Yard',
      lat: 12.9716,
      lng: 77.5946,
      notes: 'Primary manual training sedan with dual-control pedals.',
    },
    {
      id: 'VEH-402',
      registrationNumber: 'TN 36 CK 4120',
      name: 'Toyota Corolla',
      model: 'Corolla Altis',
      vehicleType: 'Car',
      manufacturer: 'Toyota',
      manufacturingYear: 2024,
      fuelType: 'Petrol',
      transmission: 'Automatic',
      purchaseDate: '2024-01-18',
      odometerReading: 16200,
      status: 'In Use',
      insuranceExpiryDate: addDays(today, 12),
      lastServiceDate: addDays(today, -45),
      nextServiceDate: addDays(today, 45),
      liveLocation: 'MG Road Practice Route',
      lat: 12.9756,
      lng: 77.6066,
      notes: 'Automatic sedan assigned to highway and city practice.',
    },
    {
      id: 'VEH-403',
      registrationNumber: 'TN 38 AP 2094',
      name: 'Honda Activa',
      model: 'Activa 6G',
      vehicleType: 'Two-Wheeler',
      manufacturer: 'Honda',
      manufacturingYear: 2023,
      fuelType: 'Petrol',
      transmission: 'Automatic',
      purchaseDate: '2023-07-05',
      odometerReading: 11340,
      status: 'Under Maintenance',
      insuranceExpiryDate: addDays(today, 95),
      lastServiceDate: addDays(today, -90),
      nextServiceDate: addDays(today, 5),
      liveLocation: 'Partner Workshop Bay 2',
      lat: 12.9635,
      lng: 77.5855,
      notes: 'Undergoing scheduled brake pad and clutch inspection.',
    },
    {
      id: 'VEH-404',
      registrationNumber: 'TN 37 DM 8812',
      name: 'Hyundai i20',
      model: 'i20 Sportz',
      vehicleType: 'Car',
      manufacturer: 'Hyundai',
      manufacturingYear: 2022,
      fuelType: 'Diesel',
      transmission: 'Manual',
      purchaseDate: '2022-09-12',
      odometerReading: 41800,
      status: 'Available',
      insuranceExpiryDate: addDays(today, 22),
      lastServiceDate: addDays(today, -80),
      nextServiceDate: addDays(today, 10),
      liveLocation: 'RTO Test Track Zone',
      lat: 12.9822,
      lng: 77.5912,
      notes: 'Equipped with dual-control kit for Car + Licence package.',
    },
    {
      id: 'VEH-405',
      registrationNumber: 'TN 36 EF 6301',
      name: 'TVS Jupiter',
      model: 'Jupiter ZX',
      vehicleType: 'Two-Wheeler',
      manufacturer: 'TVS',
      manufacturingYear: 2024,
      fuelType: 'Petrol',
      transmission: 'Automatic',
      purchaseDate: '2024-03-20',
      odometerReading: 7850,
      status: 'Available',
      insuranceExpiryDate: addDays(today, 240),
      lastServiceDate: addDays(today, -30),
      nextServiceDate: addDays(today, 60),
      liveLocation: 'Two-Wheeler Track A',
      lat: 12.9691,
      lng: 77.6011,
      notes: 'Two-Wheeler beginner training scooter.',
    },
    {
      id: 'VEH-406',
      registrationNumber: 'TN 38 BG 1945',
      name: 'Maruti Swift',
      model: 'Swift VXI',
      vehicleType: 'Car',
      manufacturer: 'Maruti Suzuki',
      manufacturingYear: 2021,
      fuelType: 'CNG',
      transmission: 'Manual',
      purchaseDate: '2021-11-04',
      odometerReading: 58900,
      status: 'Out of Service',
      insuranceExpiryDate: addDays(today, -4),
      lastServiceDate: addDays(today, -120),
      nextServiceDate: addDays(today, -5),
      liveLocation: 'School Parking Bay',
      lat: 12.9675,
      lng: 77.5965,
      notes: 'Awaiting insurance renewal and periodic servicing.',
    },
  ];
}

function seedMaintenance(): FleetMaintenanceRecord[] {
  const today = getTodayDateStr();
  return [
    {
      id: 'MNT-501',
      vehicleId: 'VEH-403',
      maintenanceType: 'Brake Repair',
      description: 'Front & rear brake shoe replacement and cable tuning.',
      startDate: addDays(today, -1),
      expectedCompletionDate: addDays(today, 2),
      serviceDate: today,
      cost: 2450,
      serviceProvider: 'FirstGear Partner Workshop',
      odometerReading: 11340,
      nextServiceDate: addDays(today, 90),
      status: 'In Progress',
      remarks: 'Parts received; awaiting final road test.',
    },
    {
      id: 'MNT-502',
      vehicleId: 'VEH-401',
      maintenanceType: 'Periodic Service',
      description: '10,000 km periodic inspection, oil & air filter change.',
      startDate: addDays(today, -65),
      expectedCompletionDate: addDays(today, -64),
      actualCompletionDate: addDays(today, -64),
      serviceDate: addDays(today, -65),
      cost: 5200,
      serviceProvider: 'Honda Authorized Service',
      odometerReading: 26800,
      nextServiceDate: addDays(today, 25),
      status: 'Completed',
      remarks: 'All dual-control linkages checked and lubricated.',
    },
    {
      id: 'MNT-503',
      vehicleId: 'VEH-404',
      maintenanceType: 'Oil Change',
      description: 'Synthetic engine oil and coolant top-up.',
      startDate: addDays(today, 10),
      expectedCompletionDate: addDays(today, 11),
      serviceDate: addDays(today, 10),
      cost: 3600,
      serviceProvider: 'Hyundai Care Center',
      odometerReading: 41800,
      nextServiceDate: addDays(today, 100),
      status: 'Scheduled',
      remarks: 'Scheduled morning bay.',
    },
    {
      id: 'MNT-504',
      vehicleId: 'VEH-406',
      maintenanceType: 'General Repair',
      description: 'CNG kit inspection and clutch plate check.',
      startDate: addDays(today, -5),
      expectedCompletionDate: addDays(today, -2),
      serviceDate: addDays(today, -5),
      cost: 4800,
      serviceProvider: 'Metro Auto Care',
      odometerReading: 58900,
      nextServiceDate: addDays(today, -2),
      status: 'Scheduled',
      remarks: 'Pending workshop clearance.',
    },
  ];
}

function seedDocuments(): FleetDocumentRecord[] {
  const today = getTodayDateStr();
  return [
    {
      id: 'DOC-601',
      vehicleId: 'VEH-401',
      documentType: 'Insurance',
      documentNumber: 'INS-FG-2026-102',
      issueDate: addDays(today, -185),
      expiryDate: addDays(today, 180),
      fileName: 'civic_insurance_2026.pdf',
      notes: 'Comprehensive commercial training policy.',
    },
    {
      id: 'DOC-602',
      vehicleId: 'VEH-402',
      documentType: 'Insurance',
      documentNumber: 'INS-FG-2025-104',
      issueDate: addDays(today, -353),
      expiryDate: addDays(today, 12),
      fileName: 'corolla_insurance.pdf',
      notes: 'Renewal quote requested.',
    },
    {
      id: 'DOC-603',
      vehicleId: 'VEH-404',
      documentType: 'Pollution Under Control Certificate',
      documentNumber: 'PUC-FG-8821',
      issueDate: addDays(today, -158),
      expiryDate: addDays(today, 22),
      fileName: 'i20_puc_cert.pdf',
    },
    {
      id: 'DOC-604',
      vehicleId: 'VEH-405',
      documentType: 'Registration Certificate',
      documentNumber: 'RC-FG-2150',
      issueDate: '2024-03-20',
      expiryDate: '2039-03-19',
      fileName: 'jupiter_rc.pdf',
    },
    {
      id: 'DOC-605',
      vehicleId: 'VEH-406',
      documentType: 'Insurance',
      documentNumber: 'INS-FG-2025-112',
      issueDate: addDays(today, -369),
      expiryDate: addDays(today, -4),
      fileName: 'swift_insurance_expired.pdf',
      notes: 'Expired — vehicle blocked from bookings.',
    },
    {
      id: 'DOC-606',
      vehicleId: 'VEH-403',
      documentType: 'Fitness Certificate',
      documentNumber: 'FIT-FG-207',
      issueDate: addDays(today, -360),
      expiryDate: addDays(today, 5),
      fileName: 'activa_fitness.pdf',
    },
  ];
}

export function loadFleetVehicles(): FleetVehicle[] {
  try {
    const raw = localStorage.getItem(VEHICLES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FleetVehicle[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback
  }
  return seedVehicles();
}

export function saveFleetVehicles(vehicles: FleetVehicle[]): void {
  try {
    localStorage.setItem(VEHICLES_KEY, JSON.stringify(vehicles));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadFleetMaintenance(): FleetMaintenanceRecord[] {
  try {
    const raw = localStorage.getItem(MAINTENANCE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FleetMaintenanceRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback
  }
  return seedMaintenance();
}

export function saveFleetMaintenance(records: FleetMaintenanceRecord[]): void {
  try {
    localStorage.setItem(MAINTENANCE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadFleetDocuments(): FleetDocumentRecord[] {
  try {
    const raw = localStorage.getItem(DOCUMENTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FleetDocumentRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback
  }
  return seedDocuments();
}

export function saveFleetDocuments(records: FleetDocumentRecord[]): void {
  try {
    localStorage.setItem(DOCUMENTS_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

export function getDocumentValidity(
  expiryDate: string,
  today = getTodayDateStr()
): {
  status: DocumentValidityStatus;
  daysRemaining: number;
  warningLabel: string;
} {
  const days = daysBetweenDates(today, expiryDate);
  if (days < 0) {
    return {
      status: 'Expired',
      daysRemaining: days,
      warningLabel: `Expired ${Math.abs(days)}d ago`,
    };
  }
  if (days === 0) {
    return {
      status: 'Expired',
      daysRemaining: 0,
      warningLabel: 'Expires today',
    };
  }
  if (days <= 7) {
    return {
      status: 'Expiring Soon',
      daysRemaining: days,
      warningLabel: `Expires in ${days}d (≤7d alert)`,
    };
  }
  if (days <= 15) {
    return {
      status: 'Expiring Soon',
      daysRemaining: days,
      warningLabel: `Expires in ${days}d (≤15d alert)`,
    };
  }
  if (days <= 30) {
    return {
      status: 'Expiring Soon',
      daysRemaining: days,
      warningLabel: `Expires in ${days}d (≤30d alert)`,
    };
  }
  return {
    status: 'Valid',
    daysRemaining: days,
    warningLabel: `${days}d remaining`,
  };
}

export function formatVehicleOptionLabel(v: FleetVehicle): string {
  return `${v.name} · ${v.registrationNumber}`;
}

export function checkVehicleBookingEligibility(
  vehicle: FleetVehicle,
  requestedDate: string,
  maintenanceRecords: FleetMaintenanceRecord[],
  documents: FleetDocumentRecord[]
): { eligible: boolean; reason?: string } {
  if (vehicle.status === 'Retired') {
    return { eligible: false, reason: `${vehicle.name} (${vehicle.registrationNumber}) is Retired.` };
  }
  if (vehicle.status === 'Out of Service') {
    return {
      eligible: false,
      reason: `${vehicle.name} (${vehicle.registrationNumber}) is Out of Service.`,
    };
  }
  if (vehicle.status === 'Under Maintenance') {
    return {
      eligible: false,
      reason: `${vehicle.name} (${vehicle.registrationNumber}) is currently Under Maintenance.`,
    };
  }

  const overlappingMaint = maintenanceRecords.find(
    (m) =>
      m.vehicleId === vehicle.id &&
      (m.status === 'Scheduled' || m.status === 'In Progress') &&
      requestedDate >= m.startDate &&
      requestedDate <= m.expectedCompletionDate
  );
  if (overlappingMaint) {
    return {
      eligible: false,
      reason: `${vehicle.name} (${vehicle.registrationNumber}) has ${overlappingMaint.maintenanceType} scheduled from ${overlappingMaint.startDate} to ${overlappingMaint.expectedCompletionDate}.`,
    };
  }

  const today = getTodayDateStr();
  const expiredDoc = documents.find(
    (d) =>
      d.vehicleId === vehicle.id &&
      (d.documentType === 'Insurance' ||
        d.documentType === 'Registration Certificate' ||
        d.documentType === 'Pollution Under Control Certificate') &&
      getDocumentValidity(d.expiryDate, today).status === 'Expired'
  );
  if (expiredDoc) {
    return {
      eligible: false,
      reason: `${vehicle.name} (${vehicle.registrationNumber}) has an expired mandatory ${expiredDoc.documentType}.`,
    };
  }

  return { eligible: true };
}
