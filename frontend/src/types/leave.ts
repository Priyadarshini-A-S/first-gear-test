export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';

export interface LeaveDecisionHistoryEntry {
  actorName: string;
  actorRole: string;
  decision: LeaveStatus;
  remarks: string;
  timestamp: string;
}

export interface EmployeeLeaveRequest {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  requesterRole: 'Staff' | 'Instructor';
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  createdDate: string;
  decisionDate?: string;
  decisionBy?: string;
  decisionRemarks?: string;
  decisionHistory: LeaveDecisionHistoryEntry[];
}

export interface LearnerAbsenceRequest {
  id: string;
  learnerId: string;
  learnerName: string;
  learnerEmail: string;
  assignedInstructorId: string;
  assignedInstructorName: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  createdDate: string;
  instructorDecisionDate?: string;
  instructorRemarks?: string;
  adminOverride?: boolean;
  adminOverrideReason?: string;
  decisionHistory: LeaveDecisionHistoryEntry[];
}
