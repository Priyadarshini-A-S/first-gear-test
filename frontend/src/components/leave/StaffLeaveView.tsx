import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { CheckCircle2, Eye, RotateCcw, Send } from 'lucide-react';
import Modal from '../common/Modal';
import PageHeader from '../common/PageHeader';
import LeaveStatusBadge from './LeaveStatusBadge';
import { useAuth } from '../../context/AuthContext';
import { getTodayDateStr } from '../../data/fleetStore';
import {
  loadEmployeeLeaves,
  saveEmployeeLeaves,
  validateLeaveInput,
} from '../../data/leaveStore';
import type { EmployeeLeaveRequest } from '../../types/leave';

export default function StaffLeaveView() {
  const { user } = useAuth();
  const today = getTodayDateStr();

  const [empLeaves, setEmpLeaves] =
    useState<EmployeeLeaveRequest[]>(loadEmployeeLeaves);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [viewing, setViewing] = useState<EmployeeLeaveRequest | null>(null);

  const myLeaves = useMemo(() => {
    const email = (user?.email || '').toLowerCase();
    const name = (user?.name || '').toLowerCase();
    return empLeaves.filter(
      (r) =>
        r.requesterRole === 'Staff' &&
        (r.requesterEmail.toLowerCase() === email ||
          r.requesterName.toLowerCase() === name)
    );
  }, [empLeaves, user]);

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
      requesterId: user?.id || 'staff',
      requesterName: user?.name || 'Staff',
      requesterEmail: user?.email || 'staff@firstgear.com',
      requesterRole: 'Staff',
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
    setToast('Leave request submitted for Admin review.');
    window.setTimeout(() => setToast(null), 5000);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Leave Requests"
        description="Submit your leave request and track its approval status."
      />

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast} (Mock frontend state)</span>
        </div>
      )}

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
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                  setReason('');
                  setFormError('');
                }}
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
                  <th className="px-4 py-3">Decision Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2D3A47]/10">
                {myLeaves.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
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
                      <td className="px-4 py-3 text-xs text-[#2D3A47]/85 max-w-[160px] truncate">
                        {r.reason}
                      </td>
                      <td className="px-4 py-3">
                        <LeaveStatusBadge status={r.status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-[#2D3A47]">
                        {r.createdDate}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#2D3A47]">
                        {r.decisionDate || '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setViewing(r)}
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

      <Modal
        isOpen={Boolean(viewing)}
        title={viewing ? `Leave Request — ${viewing.id}` : ''}
        onClose={() => setViewing(null)}
      >
        {viewing && (
          <div className="space-y-2 text-xs text-[#2D3A47] rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-4">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">
                {viewing.fromDate} to {viewing.toDate}
              </span>
              <LeaveStatusBadge status={viewing.status} />
            </div>
            <div>
              <strong>Reason:</strong> {viewing.reason}
            </div>
            {viewing.decisionRemarks && (
              <div>
                <strong>Admin Remarks:</strong> {viewing.decisionRemarks}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
