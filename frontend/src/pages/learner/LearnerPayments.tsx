import { useMemo } from 'react';
import DataTable from '../../components/common/DataTable';
import type { TableColumn } from '../../components/common/DataTable';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import {
  formatIsoDate,
  getLearnerByUserId,
  getPaymentsForLearner,
} from '../../data/csvQueries';
import type { JoinedLearnerPayment } from '../../data/csvQueries';

export default function LearnerPayments() {
  const { user } = useAuth();
  const learner = user ? getLearnerByUserId(user.id) : null;

  const payments = useMemo(
    () => (learner ? getPaymentsForLearner(learner.id) : []),
    [learner]
  );

  if (!learner) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6">
        <EmptyState title="Learner profile not found" />
      </div>
    );
  }

  const totalSuccessful = payments
    .filter((p) => p.payment.status === 'SUCCESS')
    .reduce((sum, p) => sum + p.payment.amount, 0);

  const columns: TableColumn<JoinedLearnerPayment>[] = [
    {
      key: 'date',
      header: 'Payment Date',
      render: (item) => (
        <span className="font-medium text-[#111827]">
          {formatIsoDate(item.payment.payment_date)}
        </span>
      ),
    },
    {
      key: 'course',
      header: 'Related Enrollment',
      render: (item) => (
        <div>
          <p className="text-sm font-medium text-[#111827]">
            {item.course?.name || 'Enrollment'}
          </p>
          <p className="text-[11px] font-mono text-slate-400">
            {item.payment.enrollment_id.slice(0, 8)}
          </p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (item) => (
        <span className="font-semibold text-[#111827]">
          ₹{item.payment.amount.toLocaleString()}
        </span>
      ),
    },
    {
      key: 'method',
      header: 'Method',
      render: (item) => (
        <span className="text-xs font-medium text-slate-600">
          {item.payment.method}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => (
        <StatusBadge
          label={item.payment.status}
          tone={item.payment.status === 'SUCCESS' ? 'emerald' : 'rose'}
          dot
        />
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Payments"
        description="Your recorded payment history (totals derived from available payment records)."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-500">
            Total Successful Payments (Derived)
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-[#111827]">
            ₹{totalSuccessful.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-500">
            Payment Records Count
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-[#111827]">
            {payments.length}
          </p>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={payments}
        keyExtractor={(item) => item.payment.id}
        emptyTitle="No payment records found"
      />
    </div>
  );
}
