export interface LiveGpsEntry {
  registrationNumber: string;
  vehicleModel: string;
  instructorName: string;
  bookingId?: string;
  lat: number;
  lng: number;
  accuracy: number;
  updatedAt: string;
  active: boolean;
}

const LIVE_GPS_STORAGE_KEY = 'firstgear_live_vehicle_gps_v1';
export const LIVE_GPS_EVENT = 'firstgear-gps-updated';

function normalizeReg(reg: string): string {
  return reg.trim().toUpperCase().replace(/\s+/g, ' ');
}

export function loadAllLiveGps(): Record<string, LiveGpsEntry> {
  try {
    const raw = localStorage.getItem(LIVE_GPS_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Record<string, LiveGpsEntry>;
  } catch {
    // Ignore storage errors
  }
  return {};
}

export function getLiveGpsForVehicle(
  registrationNumber: string
): LiveGpsEntry | null {
  const map = loadAllLiveGps();
  return map[normalizeReg(registrationNumber)] || null;
}

export function upsertLiveGps(entry: LiveGpsEntry): void {
  const map = loadAllLiveGps();
  map[normalizeReg(entry.registrationNumber)] = {
    ...entry,
    registrationNumber: normalizeReg(entry.registrationNumber),
  };
  try {
    localStorage.setItem(LIVE_GPS_STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new Event(LIVE_GPS_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function stopLiveGpsForVehicle(registrationNumber: string): void {
  const map = loadAllLiveGps();
  const key = normalizeReg(registrationNumber);
  if (map[key]) {
    map[key] = {
      ...map[key],
      active: false,
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(LIVE_GPS_STORAGE_KEY, JSON.stringify(map));
      window.dispatchEvent(new Event(LIVE_GPS_EVENT));
    } catch {
      // Ignore storage errors
    }
  }
}

/**
 * Starts browser Geolocation API watchPosition for an instructor's active lesson.
 * Returns the watchId or throws/calls onError if geolocation is unavailable or denied.
 */
export function startVehicleGpsWatch(params: {
  registrationNumber: string;
  vehicleModel: string;
  instructorName: string;
  bookingId?: string;
  onUpdate: (entry: LiveGpsEntry) => void;
  onError: (message: string) => void;
}): number | null {
  if (!('geolocation' in navigator)) {
    params.onError('Geolocation is not supported by this browser.');
    return null;
  }

  return navigator.geolocation.watchPosition(
    (pos) => {
      const entry: LiveGpsEntry = {
        registrationNumber: normalizeReg(params.registrationNumber),
        vehicleModel: params.vehicleModel,
        instructorName: params.instructorName,
        bookingId: params.bookingId,
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: Math.round(pos.coords.accuracy),
        updatedAt: new Date().toISOString(),
        active: true,
      };
      upsertLiveGps(entry);
      params.onUpdate(entry);
    },
    (err) => {
      if (err.code === err.PERMISSION_DENIED) {
        params.onError(
          'Location permission denied. Please allow location access in your browser.'
        );
      } else if (err.code === err.POSITION_UNAVAILABLE) {
        params.onError('Device GPS position is currently unavailable.');
      } else if (err.code === err.TIMEOUT) {
        params.onError('Location request timed out. Retrying...');
      } else {
        params.onError(err.message || 'Unable to read device GPS.');
      }
    },
    {
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 15000,
    }
  );
}

export function clearVehicleGpsWatch(watchId: number | null): void {
  if (watchId !== null && 'geolocation' in navigator) {
    navigator.geolocation.clearWatch(watchId);
  }
}
