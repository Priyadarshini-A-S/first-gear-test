import { useMemo, useState } from 'react';
import {
  CalendarOff,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  RotateCcw,
  Search,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import Modal from '../common/Modal';
import PageHeader from '../common/PageHeader';
import LeaveStatusBadge from './LeaveStatusBadge';
import { useAuth } from '../../context/AuthContext';
import { getTodayDateStr } from '../../data/fleetStore';
import {
  loadEmployeeLeaves,
  loadLearnerAbsences,
  saveEmployeeLeaves,
  saveLearnerAbsences,
} from '../../data/leaveStore';
import type {
  EmployeeLeaveRequest,
  LearnerAbsenceRequest,
  LeaveStatus,
} from '../../types/leave';

type AdminLeaveTab = 'employees' | 'learners';

export default function AdminLeaveView() {
  const { user } = useAuth();
  const today = getTodayDateStr();

  const [activeTab, setActiveTab] = useState<AdminLeaveTab>('employees');
  const [empRequests, setEmpRequests] =
    useState<EmployeeLeaveRequest[]>(loadEmployeeLeaves);
  const [learnerRequests, setLearnerRequests] =
    useState<LearnerAbsenceRequest[]>(loadLearnerAbsences);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'Staff' | 'Instructor'>(
    'ALL'
  );
  const [statusFilter, setStatusFilter] = useState<'ALL' | LeaveStatus>('ALL');

  const [viewingEmp, setViewingEmp] = useState<EmployeeLeaveRequest | null>(
    null
  );
  const [viewingLearner, setViewingLearner] =
    useState<LearnerAbsenceRequest | null>(null);

  const [decisionTarget, setDecisionTarget] = useState<{
    req: EmployeeLeaveRequest;
    action: 'Approved' | 'Rejected';
  } | null>(null);
  const [decisionRemarks, setDecisionRemarks] = useState('');
  const [decisionError, setDecisionError] = useState('');

  const [overrideTarget, setOverrideTarget] =
    useState<LearnerAbsenceRequest | null>(null);
  const [overrideStatus, setOverrideStatus] =
    useState<LeaveStatus>('Approved');
  const [overrideReason, setOverrideReason] = useState('');
  const [overrideError, setOverrideError] = useState('');

  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 5000);
  };

  const summary = useMemo(() => {
    const list = activeTab === 'employees' ? empRequests : learnerRequests;
    return {
      total: list.length,
      pending: list.filter((r) => r.status === 'Pending').length,
      approved: list.filter((r) => r.status === 'Approved').length,
      rejected: list.filter((r) => r.status === 'Rejected').length,
    };
  }, [activeTab, empRequests, learnerRequests]);

  const hasFilters =
    search.trim() !== '' ||
    (activeTab === 'employees' && roleFilter !== 'ALL') ||
    statusFilter !== 'ALL';

  const clearFilters = () => {
    setSearch('');
    setRoleFilter('ALL');
    setStatusFilter('ALL');
  };

  const filteredEmp = useMemo(() => {
    const q = search.trim().toLowerCase();
    return empRequests.filter((r) => {
      if (roleFilter !== 'ALL' && r.requesterRole !== roleFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.requesterName.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q)
      );
    });
  }, [empRequests, roleFilter, statusFilter, search]);

  const filteredLearners = useMemo(() => {
    const q = search.trim().toLowerCase();
    return learnerRequests.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.learnerName.toLowerCase().includes(q) ||
        r.assignedInstructorName.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q)
      );
    });
  }, [learnerRequests, statusFilter, search]);

  const handleConfirmEmpDecision = () => {
    if (!decisionTarget) return;
    const { req, action } = decisionTarget;
    if (action === 'Rejected' && !decisionRemarks.trim()) {
      setDecisionError('A rejection reason is required.');
      return;
    }

    const actor = user?.name || 'Admin';
    const remarks =
      decisionRemarks.trim() ||
      (action === 'Approved' ? 'Approved by Admin' : '');

    const next = empRequests.map((r) =>
      r.id === req.id
        ? {
            ...r,
            status: action,
            decisionDate: today,
            decisionBy: actor,
            decisionRemarks: remarks,
            decisionHistory: [
              ...r.decisionHistory,
              {
                actorName: actor,
                actorRole: 'Admin',
                decision: action,
                remarks,
                timestamp: today,
              },
            ],
          }
        : r
    );

    saveEmployeeLeaves(next);
    setEmpRequests(next);
    setDecisionTarget(null);
    setDecisionRemarks('');
    setDecisionError('');
    showToast(`${req.requesterName}'s leave request ${action.toLowerCase()}.`);
  };

  const handleConfirmOverride = () => {
    if (!overrideTarget) return;
    if (!overrideReason.trim()) {
      setOverrideError('Override reason is required.');
      return;
    }

    const actor = user?.name || 'Admin';
    const reason = overrideReason.trim();
    const next = learnerRequests.map((r) =>
      r.id === overrideTarget.id
        ? {
            ...r,
            status: overrideStatus,
            adminOverride: true,
            adminOverrideReason: reason,
            decisionHistory: [
              ...r.decisionHistory,
              {
                actorName: actor,
                actorRole: 'Admin (Override)',
                decision: overrideStatus,
                remarks: reason,
                timestamp: today,
              },
            ],
          }
        : r
    );

    saveLearnerAbsences(next);
    setLearnerRequests(next);
    setOverrideTarget(null);
    setOverrideReason('');
    setOverrideError('');
    showToast(
      `Admin override applied for ${overrideTarget.learnerName} (${overrideStatus}).`
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Leave Management"
        description="Review employee leave requests and monitor learner absence requests."
      />

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast} (Mock frontend state)</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#2D3A47]/10 pb-2">
        <button
          type="button"
          onClick={() => {
            setActiveTab('employees');
            clearFilters();
          }}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'employees'
              ? 'bg-[#2D3A47] text-[#FFF7E6]'
              : 'bg-white text-[#2D3A47] border border-[#2D3A47]/12 hover:bg-[#FFF7E6]'
          }`}
        >
          Staff &amp; Instructor Requests
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('learners');
            clearFilters();
          }}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'learners'
              ? 'bg-[#2D3A47] text-[#FFF7E6]'
              : 'bg-white text-[#2D3A47] border border-[#2D3A47]/12 hover:bg-[#FFF7E6]'
          }`}
        >
          Learner Absence Requests
        </button>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="flex items-center gap-3 rounded-2xl border border-[#2D3A47]/12 bg-white p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF7E6] text-[#2D3A47]">
            <CalendarOff className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/75">
              Total Requests
            </div>
            <div className="text-2xl font-bold text-[#2D3A47]">
              {summary.total}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[#A9B7C6]/45 bg-[#A9B7C6]/25 p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#2D3A47]">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/75">
              Pending Requests
            </div>
            <div className="text-2xl font-bold text-[#2D3A47]">
              {summary.pending}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[#A8B58A]/40 bg-[#A8B58A]/20 p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/75">
              Approved Requests
            </div>
            <div className="text-2xl font-bold text-[#2D3A47]">
              {summary.approved}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[#B46A72]/25 bg-[#F7C8D3]/35 p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#B46A72]">
            <XCircle className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/75">
              Rejected Requests
            </div>
            <div className="text-2xl font-bold text-[#2D3A47]">
              {summary.rejected}
            </div>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#2D3A47]/12 bg-white p-4 shadow-xs md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2D3A47]/55" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              activeTab === 'employees'
                ? 'Search by requester name or reason...'
                : 'Search by learner or instructor name...'
            }
            className="w-full rounded-xl border border-[#2D3A47]/15 bg-[#FFF7E6]/45 py-2.5 pl-10 pr-4 text-sm text-[#2D3A47] placeholder-[#2D3A47]/55 focus:border-[#B46A72] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'employees' && (
            <select
              value={roleFilter}
              onChange={(e) =>
                setRoleFilter(e.target.value as 'ALL' | 'Staff' | 'Instructor')
              }
              aria-label="Filter by role"
              className="rounded-xl border border-[#2D3A47]/15 bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
            >
              <option value="ALL">All Roles</option>
              <option value="Staff">Staff</option>
              <option value="Instructor">Instructor</option>
            </select>
          )}

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | LeaveStatus)
            }
            aria-label="Filter by status"
            className="rounded-xl border border-[#2D3A47]/15 bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          {hasFilters && (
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

      {/* TAB 1 TABLE: Staff & Instructor Requests */}
      {activeTab === 'employees' && (
        <div className="overflow-hidden rounded-2xl border border-[#2D3A47]/12 bg-white shadow-xs">
          <div className="no-scrollbar overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#2D3A47]/10 bg-[#FFF7E6] text-xs font-bold uppercase tracking-wider text-[#2D3A47]">
                <tr>
                  <th className="px-4 py-3.5">Requester</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5">Leave From</th>
                  <th className="px-4 py-3.5">Leave To</th>
                  <th className="px-4 py-3.5">Reason</th>
                  <th className="px-4 py-3.5">Created Date</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2D3A47]/10">
                {filteredEmp.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-10 text-center text-sm text-[#2D3A47]/70"
                    >
                      No employee leave requests match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredEmp.map((r) => (
                    <tr
                      key={r.id}
                      className="hover:bg-[#FFF7E6]/45 transition-colors"
                    >
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#2D3A47]">
                          {r.requesterName}
                        </div>
                        <div className="text-xs text-[#2D3A47]/70">
                          {r.requesterEmail}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-[#2D3A47]">
                        {r.requesterRole}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#2D3A47]">
                        {r.fromDate}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#2D3A47]">
                        {r.toDate}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#2D3A47]/85 max-w-[220px] truncate">
                        {r.reason}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#2D3A47]">
                        {r.createdDate}
                      </td>
                      <td className="px-4 py-3.5">
                        <LeaveStatusBadge status={r.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingEmp(r)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2D3A47]/15 bg-white px-2.5 py-1 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                          {r.status === 'Pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setDecisionTarget({
                                    req: r,
                                    action: 'Approved',
                                  });
                                  setDecisionRemarks('');
                                  setDecisionError('');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#A8B58A] bg-[#A8B58A]/25 px-2.5 py-1 text-xs font-semibold text-[#2D3A47] hover:bg-[#A8B58A]/40 cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDecisionTarget({
                                    req: r,
                                    action: 'Rejected',
                                  });
                                  setDecisionRemarks('');
                                  setDecisionError('');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#B46A72]/40 bg-[#F7C8D3]/45 px-2.5 py-1 text-xs font-semibold text-[#2D3A47] hover:bg-[#F7C8D3] cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                                Reject
                              </button>
                            </>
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
      )}

      {/* TAB 2 TABLE: Learner Absence Requests */}
      {activeTab === 'learners' && (
        <div className="overflow-hidden rounded-2xl border border-[#2D3A47]/12 bg-white shadow-xs">
          <div className="no-scrollbar overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#2D3A47]/10 bg-[#FFF7E6] text-xs font-bold uppercase tracking-wider text-[#2D3A47]">
                <tr>
                  <th className="px-4 py-3.5">Learner</th>
                  <th className="px-4 py-3.5">Assigned Instructor</th>
                  <th className="px-4 py-3.5">Leave From</th>
                  <th className="px-4 py-3.5">Leave To</th>
                  <th className="px-4 py-3.5">Reason</th>
                  <th className="px-4 py-3.5">Instructor Status</th>
                  <th className="px-4 py-3.5">Created Date</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2D3A47]/10">
                {filteredLearners.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-10 text-center text-sm text-[#2D3A47]/70"
                    >
                      No learner absence requests match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredLearners.map((r) => (
                    <tr
                      key={r.id}
                      className="hover:bg-[#FFF7E6]/45 transition-colors"
                    >
                      <td className="px-4 py-3.5 font-semibold text-[#2D3A47]">
                        {r.learnerName}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#2D3A47]">
                        {r.assignedInstructorName}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#2D3A47]">
                        {r.fromDate}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#2D3A47]">
                        {r.toDate}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#2D3A47]/85 max-w-[200px] truncate">
                        {r.reason}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1">
                          <LeaveStatusBadge status={r.status} />
                          {r.adminOverride && (
                            <span className="rounded bg-[#F7C8D3]/60 px-1.5 py-0.5 text-[10px] font-bold text-[#2D3A47]">
                              Override
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#2D3A47]">
                        {r.createdDate}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingLearner(r)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2D3A47]/15 bg-white px-2.5 py-1 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOverrideTarget(r);
                              setOverrideStatus(r.status);
                              setOverrideReason('');
                              setOverrideError('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#B46A72]/35 bg-[#FFF7E6] px-2.5 py-1 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
                          >
                            <ShieldAlert className="h-3.5 w-3.5 text-[#B46A72]" />
                            Override
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Approve / Reject Employee Leave Modal */}
      <Modal
        isOpen={Boolean(decisionTarget)}
        title={
          decisionTarget
            ? `${
                decisionTarget.action === 'Approved' ? 'Approve' : 'Reject'
              } Leave Request`
            : ''
        }
        onClose={() => setDecisionTarget(null)}
      >
        {decisionTarget && (
          <div className="space-y-4 text-sm text-[#2D3A47]">
            <div className="rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-3.5 text-xs space-y-1">
              <div>
                <strong>Requester:</strong> {decisionTarget.req.requesterName} (
                {decisionTarget.req.requesterRole})
              </div>
              <div>
                <strong>Dates:</strong> {decisionTarget.req.fromDate} to{' '}
                {decisionTarget.req.toDate}
              </div>
              <div>
                <strong>Reason:</strong> {decisionTarget.req.reason}
              </div>
            </div>

            {decisionError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {decisionError}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#2D3A47]">
                {decisionTarget.action === 'Rejected'
                  ? 'Rejection Reason *'
                  : 'Remarks (Optional)'}
              </label>
              <textarea
                rows={2}
                value={decisionRemarks}
                onChange={(e) => {
                  setDecisionRemarks(e.target.value);
                  setDecisionError('');
                }}
                placeholder={
                  decisionTarget.action === 'Rejected'
                    ? 'Enter reason for rejecting this leave request...'
                    : 'Optional approval note...'
                }
                className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDecisionTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#2D3A47] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmEmpDecision}
                className="rounded-xl bg-[#B46A72] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9C565E] cursor-pointer"
              >
                Confirm {decisionTarget.action}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Admin Override Learner Absence Modal */}
      <Modal
        isOpen={Boolean(overrideTarget)}
        title="Override Instructor Decision"
        onClose={() => setOverrideTarget(null)}
      >
        {overrideTarget && (
          <div className="space-y-4 text-sm text-[#2D3A47]">
            <div className="rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-3.5 text-xs space-y-1">
              <div>
                <strong>Learner:</strong> {overrideTarget.learnerName}
              </div>
              <div>
                <strong>Assigned Instructor:</strong>{' '}
                {overrideTarget.assignedInstructorName}
              </div>
              <div>
                <strong>Current Status:</strong> {overrideTarget.status}
              </div>
            </div>

            {overrideError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {overrideError}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#2D3A47]">
                New Status
              </label>
              <select
                value={overrideStatus}
                onChange={(e) =>
                  setOverrideStatus(e.target.value as LeaveStatus)
                }
                className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              >
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
                <option value="Pending">Pending</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2D3A47]">
                Override Reason *
              </label>
              <textarea
                rows={2}
                value={overrideReason}
                onChange={(e) => {
                  setOverrideReason(e.target.value);
                  setOverrideError('');
                }}
                placeholder="Explain why Admin is overriding the instructor decision..."
                className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#2D3A47] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmOverride}
                className="rounded-xl bg-[#B46A72] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9C565E] cursor-pointer"
              >
                Apply Override
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* View Employee Request Modal */}
      <Modal
        isOpen={Boolean(viewingEmp)}
        title={viewingEmp ? `Leave Request — ${viewingEmp.id}` : ''}
        onClose={() => setViewingEmp(null)}
      >
        {viewingEmp && (
          <div className="space-y-3 text-xs text-[#2D3A47]">
            <div className="rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm">
                  {viewingEmp.requesterName} ({viewingEmp.requesterRole})
                </span>
                <LeaveStatusBadge status={viewingEmp.status} />
              </div>
              <div>
                <strong>Dates:</strong> {viewingEmp.fromDate} to{' '}
                {viewingEmp.toDate}
              </div>
              <div>
                <strong>Reason:</strong> {viewingEmp.reason}
              </div>
              {viewingEmp.decisionRemarks && (
                <div>
                  <strong>Remarks:</strong> {viewingEmp.decisionRemarks}
                </div>
              )}
            </div>

            {viewingEmp.decisionHistory.length > 0 && (
              <div className="space-y-1.5">
                <div className="font-bold uppercase text-[#B46A72]">
                  Decision History
                </div>
                {viewingEmp.decisionHistory.map((h, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#2D3A47]/10 p-2.5"
                  >
                    <strong>{h.actorName}</strong> ({h.actorRole}) marked{' '}
                    <strong>{h.decision}</strong> on {h.timestamp} —{' '}
                    {h.remarks}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* View Learner Absence Modal */}
      <Modal
        isOpen={Boolean(viewingLearner)}
        title={viewingLearner ? `Absence Request — ${viewingLearner.id}` : ''}
        onClose={() => setViewingLearner(null)}
      >
        {viewingLearner && (
          <div className="space-y-3 text-xs text-[#2D3A47]">
            <div className="rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm">
                  {viewingLearner.learnerName}
                </span>
                <LeaveStatusBadge status={viewingLearner.status} />
              </div>
              <div>
                <strong>Assigned Instructor:</strong>{' '}
                {viewingLearner.assignedInstructorName}
              </div>
              <div>
                <strong>Dates:</strong> {viewingLearner.fromDate} to{' '}
                {viewingLearner.toDate}
              </div>
              <div>
                <strong>Reason:</strong> {viewingLearner.reason}
              </div>
              {viewingLearner.instructorRemarks && (
                <div>
                  <strong>Instructor Remarks:</strong>{' '}
                  {viewingLearner.instructorRemarks}
                </div>
              )}
            </div>

            {viewingLearner.decisionHistory.length > 0 && (
              <div className="space-y-1.5">
                <div className="font-bold uppercase text-[#B46A72]">
                  Decision History
                </div>
                {viewingLearner.decisionHistory.map((h, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#2D3A47]/10 p-2.5"
                  >
                    <strong>{h.actorName}</strong> ({h.actorRole}) marked{' '}
                    <strong>{h.decision}</strong> on {h.timestamp} —{' '}
                    {h.remarks}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
