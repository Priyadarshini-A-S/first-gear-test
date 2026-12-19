import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { CheckCircle2, Eye, RotateCcw, Send } from 'lucide-react';
import Modal from '../common/Modal';
import PageHeader from '../common/PageHeader';
import LeaveStatusBadge from './LeaveStatusBadge';
import { useAuth } from '../../context/AuthContext';
import { getTodayDateStr } from '../../data/fleetStore';
import {
  loadLearnerAbsences,
  saveLearnerAbsences,
  validateLeaveInput,
} from '../../data/leaveStore';
import type { LearnerAbsenceRequest } from '../../types/leave';

export default function LearnerAbsenceView() {
  const { user } = useAuth();
  const today = getTodayDateStr();

  const [absences, setAbsences] =
    useState<LearnerAbsenceRequest[]>(loadLearnerAbsences);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [viewing, setViewing] = useState<LearnerAbsenceRequest | null>(null);

  const myAbsences = useMemo(() => {
    const email = (user?.email || '').toLowerCase();
    const name = (user?.name || '').toLowerCase();
    return absences.filter(
      (r) =>
        r.learnerEmail.toLowerCase() === email ||
        r.learnerName.toLowerCase() === name
    );
  }, [absences, user]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const err = validateLeaveInput({
      fromDate,
      toDate,
      reason,
      existingForPerson: myAbsences,
    });
    if (err) {
      setFormError(err);
      return;
    }

    const created: LearnerAbsenceRequest = {
      id: `ABS-${200 + absences.length + 1}`,
      learnerId: user?.id || 'learner',
      learnerName: user?.name || 'Learner',
      learnerEmail: user?.email || 'learner@firstgear.com',
      assignedInstructorId: 'INS-201',
      assignedInstructorName: 'David Miller',
      fromDate,
      toDate,
      reason: reason.trim(),
      status: 'Pending',
      createdDate: today,
      decisionHistory: [],
    };

    const next = [created, ...absences];
    saveLearnerAbsences(next);
    setAbsences(next);
    setFromDate('');
    setToDate('');
    setReason('');
    setFormError('');
    setToast('Absence request submitted to your Instructor.');
    window.setTimeout(() => setToast(null), 5000);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Absence Requests"
        description="Submit an absence request and track your Instructor's decision."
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
            Apply for Absence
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
                placeholder="Provide reason for your absence..."
                className="mt-1.5 block w-full rounded-xl border border-[#2D3A47]/15 px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-[#B46A72] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9C565E] transition-colors cursor-pointer"
              >
                <Send className="h-4 w-4" />
                Submit Request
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
              My Absence History
            </h2>
          </div>
          <div className="no-scrollbar overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#2D3A47]/10 bg-[#FFF7E6] text-xs font-bold uppercase tracking-wider text-[#2D3A47]">
                <tr>
                  <th className="px-4 py-3">Leave From</th>
                  <th className="px-4 py-3">Leave To</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Instructor Status</th>
                  <th className="px-4 py-3">Created Date</th>
                  <th className="px-4 py-3">Instructor Remarks</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2D3A47]/10">
                {myAbsences.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-8 text-center text-xs text-[#2D3A47]/70"
                    >
                      No absence requests submitted yet.
                    </td>
                  </tr>
                ) : (
                  myAbsences.map((r) => (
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
                      <td className="px-4 py-3 text-xs text-[#2D3A47]/80 max-w-[160px] truncate">
                        {r.instructorRemarks || '—'}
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
        title={viewing ? `Absence Request — ${viewing.id}` : ''}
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
              <strong>Assigned Instructor:</strong>{' '}
              {viewing.assignedInstructorName}
            </div>
            <div>
              <strong>Reason:</strong> {viewing.reason}
            </div>
            {viewing.instructorRemarks && (
              <div>
                <strong>Instructor Remarks:</strong>{' '}
                {viewing.instructorRemarks}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
