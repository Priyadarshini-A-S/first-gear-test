-- 002_leave_requests.sql
-- Persists leave requests (staff & instructors) and learner absence notices,
-- which were previously kept only in the browser. Non-destructive.

CREATE TABLE IF NOT EXISTS leave_requests (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind              TEXT NOT NULL CHECK (kind IN ('EMPLOYEE_LEAVE', 'LEARNER_ABSENCE')),
  from_date         DATE NOT NULL,
  to_date           DATE NOT NULL,
  reason            TEXT NOT NULL CHECK (length(trim(reason)) >= 3),
  status            TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
  decided_by        UUID REFERENCES users(id) ON DELETE SET NULL,
  decided_at        TIMESTAMPTZ,
  decision_remarks  TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (to_date >= from_date)
);

CREATE INDEX IF NOT EXISTS idx_leave_requests_requester ON leave_requests(requester_user_id, from_date);
CREATE INDEX IF NOT EXISTS idx_leave_requests_status ON leave_requests(status, from_date);
