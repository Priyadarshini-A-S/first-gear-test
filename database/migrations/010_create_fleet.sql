-- Migration 010: Fleet Maintenance, Vehicle Expenses & Traffic Fines
CREATE TABLE IF NOT EXISTS maintenance (
    maintenance_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id         UUID NOT NULL REFERENCES vehicles(vehicle_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    description        TEXT NOT NULL,
    cost               NUMERIC(12,2) NOT NULL,
    service_date       DATE NOT NULL,
    maintenance_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_maintenance_cost CHECK (cost >= 0),
    CONSTRAINT chk_maintenance_status CHECK (
        maintenance_status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED')
    )
);

CREATE TABLE IF NOT EXISTS vehicle_expenses (
    expense_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id        UUID NOT NULL REFERENCES vehicles(vehicle_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    expense_date      DATE NOT NULL,
    expense_type      VARCHAR(30) NOT NULL,
    description       TEXT NOT NULL,
    amount            NUMERIC(12,2) NOT NULL,
    vendor_name       VARCHAR(120) NOT NULL,
    receipt_reference VARCHAR(100) UNIQUE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_expenses_type CHECK (
        expense_type IN ('FUEL', 'REPAIR', 'INSURANCE', 'TOLL', 'CLEANING', 'OTHER')
    ),
    CONSTRAINT chk_expenses_amount CHECK (amount > 0)
);

CREATE TABLE IF NOT EXISTS traffic_fines (
    fine_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id     UUID NOT NULL REFERENCES vehicles(vehicle_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    instructor_id  UUID NOT NULL REFERENCES instructors(instructor_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    booking_id     UUID REFERENCES bookings(booking_id) ON UPDATE CASCADE ON DELETE SET NULL,
    fine_reference VARCHAR(80) NOT NULL UNIQUE,
    violation_date DATE NOT NULL,
    violation_type VARCHAR(100) NOT NULL,
    fine_amount    NUMERIC(12,2) NOT NULL,
    payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    paid_at        TIMESTAMPTZ,
    CONSTRAINT chk_fines_amount CHECK (fine_amount >= 0),
    CONSTRAINT chk_fines_status CHECK (payment_status IN ('PENDING', 'PAID', 'DISPUTED'))
);

CREATE INDEX IF NOT EXISTS idx_maintenance_vehicle_date ON maintenance(vehicle_id, service_date);
CREATE INDEX IF NOT EXISTS idx_expenses_vehicle_date    ON vehicle_expenses(vehicle_id, expense_date);
CREATE INDEX IF NOT EXISTS idx_fines_vehicle_id         ON traffic_fines(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_fines_instructor_id      ON traffic_fines(instructor_id);
