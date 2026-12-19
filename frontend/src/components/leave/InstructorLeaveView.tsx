import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Eye,
  RotateCcw,
  Search,
  Send,
  X,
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
  validateLeaveInput,
} from '../../data/leaveStore';
import type {
  EmployeeLeaveRequest,
  LearnerAbsenceRequest,
} from '../../types/leave';

type InstructorLeaveTab = 'my-leave' | 'learner-leave';

export default function InstructorLeaveView() {
  const { user } = useAuth();
  const today = getTodayDateStr();

  const [activeTab, setActiveTab] = useState<InstructorLeaveTab>('my-leave');
  const [empLeaves, setEmpLeaves] =
    useState<EmployeeLeaveRequest[]>(loadEmployeeLeaves);
  const [learnerAbsences, setLearnerAbsences] =
    useState<LearnerAbsenceRequest[]>(loadLearnerAbsences);

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const [learnerSearch, setLearnerSearch] = useState('');
  const [viewingEmp, setViewingEmp] = useState<EmployeeLeaveRequest | null>(
    null
  );
  const [viewingLearner, setViewingLearner] =
    useState<LearnerAbsenceRequest | null>(null);
  const [decisionTarget, setDecisionTarget] = useState<{
    req: LearnerAbsenceRequest;
    action: 'Approved' | 'Rejected';
  } | null>(null);
  const [decisionRemarks, setDecisionRemarks] = useState('');
  const [decisionError, setDecisionError] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 5000);
  };

  const myLeaves = useMemo(() => {
    const email = (user?.email || '').toLowerCase();
    const name = (user?.name || '').toLowerCase();
    return empLeaves.filter(
      (r) =>
        r.requesterRole === 'Instructor' &&
        (r.requesterEmail.toLowerCase() === email ||
          r.requesterName.toLowerCase() === name)
    );
  }, [empLeaves, user]);

  const myLearnerRequests = useMemo(() => {
    const name = (user?.name || '').toLowerCase();
    const q = learnerSearch.trim().toLowerCase();
    return learnerAbsences.filter((r) => {
      const assignedToMe =
        r.assignedInstructorName.toLowerCase() === name ||
        (user?.email === 'instructor@firstgear.com' &&
          r.assignedInstructorId === 'INS-201');
      if (!assignedToMe) return false;
      if (!q) return true;
      return (
        r.learnerName.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q)
      );
    });
  }, [learnerAbsences, user, learnerSearch]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const err = validateLeaveInput({
      fromDate,
      toDate,
      reason,
      existingForPerson: myLeaves,
    });
    if (err) {
      setFormError(err);
      return;
    }

    const created: EmployeeLeaveRequest = {
      id: `LVE-${100 + empLeaves.length + 1}`,
      requesterId: user?.id || 'instructor',
      requesterName: user?.name || 'Instructor',
      requesterEmail: user?.email || 'instructor@firstgear.com',
      requesterRole: 'Instructor',
      fromDate,
      toDate,
      reason: reason.trim(),
      status: 'Pending',
      createdDate: today,
      decisionHistory: [],
    };

    const next = [created, ...empLeaves];
    saveEmployeeLeaves(next);
    setEmpLeaves(next);
    setFromDate('');
    setToDate('');
    setReason('');
    setFormError('');
    showToast('Leave request submitted for Admin review.');
  };

  const handleReset = () => {
    setFromDate('');
    setToDate('');
    setReason('');
    setFormError('');
  };

  const handleConfirmLearnerDecision = () => {
    if (!decisionTarget) return;
    const { req, action } = decisionTarget;
    if (action === 'Rejected' && !decisionRemarks.trim()) {
      setDecisionError('Remarks are required when rejecting a request.');
      return;
    }

    const actor = user?.name || 'Instructor';
    const remarks =
      decisionRemarks.trim() ||
      (action === 'Approved' ? 'Approved by Instructor' : '');

    const next = learnerAbsences.map((r) =>
      r.id === req.id
        ? {
            ...r,
            status: action,
            instructorDecisionDate: today,
            instructorRemarks: remarks,
            decisionHistory: [
              ...r.decisionHistory,
              {
                actorName: actor,
                actorRole: 'Instructor',
                decision: action,
                remarks,
                timestamp: today,
              },
            ],
          }
        : r
    );

    saveLearnerAbsences(next);
    setLearnerAbsences(next);
    setDecisionTarget(null);
    setDecisionRemarks('');
    setDecisionError('');
    showToast(`${req.learnerName}'s absence request ${action.toLowerCase()}.`);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Leave Management"
        description="Manage your leave requests and learner absence requests."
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
          onClick={() => setActiveTab('my-leave')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'my-leave'
              ? 'bg-[#2D3A47] text-[#FFF7E6]'
              : 'bg-white text-[#2D3A47] border border-[#2D3A47]/12 hover:bg-[#FFF7E6]'
          }`}
        >
          My Leave Requests
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('learner-leave')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'learner-leave'
              ? 'bg-[#2D3A47] text-[#FFF7E6]'
              : 'bg-white text-[#2D3A47] border border-[#2D3A47]/12 hover:bg-[#FFF7E6]'
          }`}
        >
          Learner Leave Requests
        </button>
      </div>

      {/* TAB 1: Two-Panel Layout (Apply for Leave + My Leave History) */}
      {activeTab === 'my-leave' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="lg:col-span-4 rounded-2xl border border-[#2D3A47]/12 bg-white p-5 shadow-xs">
            <h2 className="text-base font-bold text-[#2D3A47] mb-4">
              Apply for Leave
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  From Date *
                </label>
                <input
                  required
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    setFormError('');
                  }}
                  className="mt-1.5 block w-full rounded-xl border border-[#2D3A47]/15 px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  To Date *
                </label>
                <input
                  required
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setFormError('');
                  }}
                  className="mt-1.5 block w-full rounded-xl border border-[#2D3A47]/15 px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D3A47]">
                  Reason *
                </label>
                <textarea
                  required
                  rows={3}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setFormError('');
                  }}
                  placeholder="Provide reason for your leave..."
                  className="mt-1.5 block w-full rounded-xl border border-[#2D3A47]/15 px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#B46A72] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9C565E] transition-colors cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  Submit Leave Request
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#2D3A47]/20 bg-white px-4 py-2.5 text-sm font-semibold text-[#2D3A47] hover:bg-[#FFF7E6] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>
            </form>
          </section>

          <section className="lg:col-span-8 overflow-hidden rounded-2xl border border-[#2D3A47]/12 bg-white shadow-xs">
            <div className="border-b border-[#2D3A47]/10 px-5 py-4">
              <h2 className="text-base font-bold text-[#2D3A47]">
                My Leave History
              </h2>
            </div>
            <div className="no-scrollbar overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#2D3A47]/10 bg-[#FFF7E6] text-xs font-bold uppercase tracking-wider text-[#2D3A47]">
                  <tr>
                    <th className="px-4 py-3">Leave From</th>
                    <th className="px-4 py-3">Leave To</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Admin Status</th>
                    <th className="px-4 py-3">Created Date</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2D3A47]/10">
                  {myLeaves.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-xs text-[#2D3A47]/70"
                      >
                        No leave requests submitted yet.
                      </td>
                    </tr>
                  ) : (
                    myLeaves.map((r) => (
                      <tr
                        key={r.id}
                        className="hover:bg-[#FFF7E6]/45 transition-colors"
                      >
                        <td className="px-4 py-3 text-xs text-[#2D3A47]">
                          {r.fromDate}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#2D3A47]">
                          {r.toDate}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#2D3A47]/85 max-w-[180px] truncate">
                          {r.reason}
                        </td>
                        <td className="px-4 py-3">
                          <LeaveStatusBadge status={r.status} />
                        </td>
                        <td className="px-4 py-3 text-xs text-[#2D3A47]">
                          {r.createdDate}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setViewingEmp(r)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2D3A47]/15 bg-white px-2.5 py-1 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Learner Leave Requests */}
      {activeTab === 'learner-leave' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#2D3A47]/12 bg-white p-4 shadow-xs">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2D3A47]/55" />
              <input
                type="text"
                value={learnerSearch}
                onChange={(e) => setLearnerSearch(e.target.value)}
                placeholder="Search assigned learner requests by name or reason..."
                className="w-full rounded-xl border border-[#2D3A47]/15 bg-[#FFF7E6]/45 py-2.5 pl-10 pr-4 text-sm text-[#2D3A47] placeholder-[#2D3A47]/55 focus:border-[#B46A72] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#2D3A47]/12 bg-white shadow-xs">
            <div className="no-scrollbar overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#2D3A47]/10 bg-[#FFF7E6] text-xs font-bold uppercase tracking-wider text-[#2D3A47]">
                  <tr>
                    <th className="px-4 py-3.5">Learner Name</th>
                    <th className="px-4 py-3.5">Leave From</th>
                    <th className="px-4 py-3.5">Leave To</th>
                    <th className="px-4 py-3.5">Reason</th>
                    <th className="px-4 py-3.5">Created Date</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2D3A47]/10">
                  {myLearnerRequests.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-10 text-center text-sm text-[#2D3A47]/70"
                      >
                        No absence requests from your assigned learners.
                      </td>
                    </tr>
                  ) : (
                    myLearnerRequests.map((r) => (
                      <tr
                        key={r.id}
                        className="hover:bg-[#FFF7E6]/45 transition-colors"
                      >
                        <td className="px-4 py-3.5 font-semibold text-[#2D3A47]">
                          {r.learnerName}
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
                              onClick={() => setViewingLearner(r)}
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
        </div>
      )}

      {/* Approve / Reject Learner Request Modal */}
      <Modal
        isOpen={Boolean(decisionTarget)}
        title={
          decisionTarget
            ? `${
                decisionTarget.action === 'Approved' ? 'Approve' : 'Reject'
              } Absence Request`
            : ''
        }
        onClose={() => setDecisionTarget(null)}
      >
        {decisionTarget && (
          <div className="space-y-4 text-sm text-[#2D3A47]">
            <div className="rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-3.5 text-xs space-y-1">
              <div>
                <strong>Learner:</strong> {decisionTarget.req.learnerName}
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
                  ? 'Rejection Remarks *'
                  : 'Remarks (Optional)'}
              </label>
              <textarea
                rows={2}
                value={decisionRemarks}
                onChange={(e) => {
                  setDecisionRemarks(e.target.value);
                  setDecisionError('');
                }}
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
                onClick={handleConfirmLearnerDecision}
                className="rounded-xl bg-[#B46A72] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9C565E] cursor-pointer"
              >
                Confirm {decisionTarget.action}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* View My Leave Modal */}
      <Modal
        isOpen={Boolean(viewingEmp)}
        title={viewingEmp ? `Leave Request — ${viewingEmp.id}` : ''}
        onClose={() => setViewingEmp(null)}
      >
        {viewingEmp && (
          <div className="space-y-2 text-xs text-[#2D3A47] rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-4">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">
                {viewingEmp.fromDate} to {viewingEmp.toDate}
              </span>
              <LeaveStatusBadge status={viewingEmp.status} />
            </div>
            <div>
              <strong>Reason:</strong> {viewingEmp.reason}
            </div>
            {viewingEmp.decisionRemarks && (
              <div>
                <strong>Admin Remarks:</strong> {viewingEmp.decisionRemarks}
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
          <div className="space-y-2 text-xs text-[#2D3A47] rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-4">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">
                {viewingLearner.learnerName}
              </span>
              <LeaveStatusBadge status={viewingLearner.status} />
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
                <strong>Remarks:</strong> {viewingLearner.instructorRemarks}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
