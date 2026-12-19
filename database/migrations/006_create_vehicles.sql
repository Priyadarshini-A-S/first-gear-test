-- Migration 006: Vehicles
CREATE TABLE IF NOT EXISTS vehicles (
    vehicle_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    registration_number VARCHAR(30) NOT NULL UNIQUE,
    vehicle_type        VARCHAR(30) NOT NULL,
    model               VARCHAR(100) NOT NULL,
    vehicle_status      VARCHAR(25) NOT NULL DEFAULT 'AVAILABLE',
    insurance_expiry    DATE NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_vehicles_type CHECK (
        vehicle_type IN ('CAR_MANUAL', 'CAR_AUTOMATIC', 'MOTORCYCLE', 'HEAVY_VEHICLE')
    ),
    CONSTRAINT chk_vehicles_status CHECK (
        vehicle_status IN ('AVAILABLE', 'INACTIVE', 'UNDER_MAINTENANCE', 'UNAVAILABLE')
    )
);

CREATE INDEX IF NOT EXISTS idx_vehicles_status ON vehicles(vehicle_status);
