export type FleetVehicleType = 'Car' | 'Two-Wheeler';

export type FleetVehicleStatus =
  | 'Available'
  | 'In Use'
  | 'Under Maintenance'
  | 'Out of Service'
  | 'Retired';

export type FleetFuelType = 'Petrol' | 'Diesel' | 'Electric' | 'CNG' | 'Hybrid';

export type FleetTransmissionType = 'Manual' | 'Automatic';

export interface FleetVehicle {
  id: string;
  registrationNumber: string;
  name: string;
  model: string;
  vehicleType: FleetVehicleType;
  manufacturer: string;
  manufacturingYear: number;
  fuelType: FleetFuelType;
  transmission: FleetTransmissionType;
  purchaseDate: string;
  odometerReading: number;
  status: FleetVehicleStatus;
  insuranceProvider?: string;
  insuranceExpiryDate: string;
  lastServiceDate: string;
  nextServiceDate: string;
  liveLocation?: string;
  lat?: number;
  lng?: number;
  notes: string;
}

export type MaintenanceType =
  | 'Periodic Service'
  | 'Oil Change'
  | 'Brake Repair'
  | 'Tyre Replacement'
  | 'Engine Repair'
  | 'General Repair'
  | 'Other';

export type MaintenanceStatus =
  | 'Scheduled'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled';

export interface FleetMaintenanceRecord {
  id: string;
  vehicleId: string;
  maintenanceType: MaintenanceType;
  description: string;
  startDate: string;
  expectedCompletionDate: string;
  actualCompletionDate?: string;
  serviceDate: string;
  cost: number;
  serviceProvider: string;
  odometerReading: number;
  nextServiceDate: string;
  status: MaintenanceStatus;
  remarks: string;
}

export type FleetDocumentType =
  | 'Insurance'
  | 'Registration Certificate'
  | 'Pollution Under Control Certificate'
  | 'Fitness Certificate'
  | 'Permit'
  | 'Other';

export type DocumentValidityStatus = 'Valid' | 'Expiring Soon' | 'Expired';

export interface FleetDocumentRecord {
  id: string;
  vehicleId: string;
  documentType: FleetDocumentType;
  documentNumber: string;
  issueDate: string;
  expiryDate: string;
  fileName?: string;
  notes?: string;
}
