import { useMemo } from 'react';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import type { BadgeTone } from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import {
  getLearnerByUserId,
  getLicencesForLearner,
} from '../../data/csvQueries';
import type { CsvTestResult } from '../../types/csv';

const RESULT_TONE: Record<CsvTestResult, BadgeTone> = {
  PASS: 'emerald',
  PENDING: 'amber',
  NOT_BOOKED: 'slate',
  FAIL: 'rose',
};

export default function LearnerLicences() {
  const { user } = useAuth();
  const learner = user ? getLearnerByUserId(user.id) : null;

  const licences = useMemo(
    () => (learner ? getLicencesForLearner(learner.id) : []),
    [learner]
  );

  if (!learner) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6">
        <EmptyState title="Learner profile not found" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Licence Details"
        description="Your learner licence numbers, validity dates, and test results."
      />

      {licences.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          <EmptyState
            title="No licence records found"
            description="No licence record is currently linked to your profile."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {licences.map((lic) => (
            <div
              key={lic.id}
              className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs text-slate-400">Licence Number</p>
                  <h3 className="text-lg font-semibold text-[#111827]">
                    {lic.licence_number}
                  </h3>
                </div>
                <StatusBadge
                  label={`Test Result: ${lic.test_result}`}
                  tone={RESULT_TONE[lic.test_result]}
                  dot
                />
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-slate-400">Issue Date</p>
                  <p className="mt-0.5 text-sm font-medium text-[#111827]">
                    {lic.issue_date || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Expiry Date</p>
                  <p className="mt-0.5 text-sm font-medium text-[#111827]">
                    {lic.expiry_date || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Test Date</p>
                  <p className="mt-0.5 text-sm font-medium text-[#111827]">
                    {lic.test_date || '—'}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
