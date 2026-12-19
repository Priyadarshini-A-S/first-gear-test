import { useState } from 'react';
import { Download, Wallet } from 'lucide-react';
import ContentCard from '../../components/common/ContentCard';
import DataTable from '../../components/common/DataTable';
import type { TableColumn } from '../../components/common/DataTable';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import { Button, ErrorState, HelpTip, LoadingState, Notice, Pagination, useFlash } from '../../components/common/ui';
import PayOnlineModal from '../../components/payments/PayOnlineModal';
import { useApi } from '../../hooks/useApi';
import { api, errorMessage } from '../../lib/api';
import { BALANCE_STATUS, PAYMENT_STATUS, formatCurrency, formatDateTime } from '../../lib/format';
import type { Balance, Payment, PaymentConfig } from '../../types/api';

export default function LearnerPayments() {
  const [page, setPage] = useState(1);
  const [paying, setPaying] = useState<Balance | null>(null);
  const { flash, setFlash, error: flashError } = useFlash(8000);
  const config = useApi(() => api.get<PaymentConfig>('/payments/config'), []);
  const balances = useApi(() => api.getPaged<Balance>('/payments/balances').then((r) => r.data), []);
  const history = useApi(() => api.getPaged<Payment>('/payments', { page, pageSize: 10 }), [page]);

  const totalOutstanding = (balances.data || []).reduce((s, b) => s + b.balance, 0);
  const totalPaid = (balances.data || []).reduce((s, b) => s + b.paid, 0);

  const download = async (p: Payment) => {
    try {
      await api.download(`/payments/${p.id}/receipt`, `${p.receiptNumber}.pdf`);
    } catch (err) {
      flashError(errorMessage(err));
    }
  };

  const columns: TableColumn<Payment>[] = [
    { key: 'date', header: 'Date', render: (p) => <span className="tabular-nums">{formatDateTime(p.paymentDate)}</span> },
    { key: 'course', header: 'Course', render: (p) => p.courseName },
    { key: 'amount', header: 'Amount', render: (p) => <span className="font-semibold tabular-nums">{formatCurrency(p.amount)}</span> },
    { key: 'method', header: 'Method', render: (p) => p.method },
    { key: 'txn', header: 'Transaction ID', render: (p) => <code className="text-xs">{p.transactionId}</code> },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <div>
          <StatusBadge label={PAYMENT_STATUS[p.status].label} tone={PAYMENT_STATUS[p.status].tone} />
          {p.failureReason && p.status === 'FAILED' && <p className="mt-1 max-w-[14rem] text-xs text-[#374151]">{p.failureReason}</p>}
        </div>
      ),
    },
    {
      key: 'receipt',
      header: 'Receipt',
      render: (p) => (p.hasReceipt ? <Button size="sm" variant="secondary" icon={<Download className="h-3.5 w-3.5" />} onClick={() => download(p)}>PDF</Button> : null),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5" data-tour="page-payments">
      <PageHeader title="Payments" description="Your course fees, outstanding balance, payment history and receipts." />
      {flash}
      {config.data && !config.data.onlinePaymentsAvailable && (
        <Notice tone="info">Online payment is not available right now. You can pay by cash, card or UPI at the FirstGear office.</Notice>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2" data-tour="balance-summary">
        <StatCard label="Outstanding balance" value={formatCurrency(totalOutstanding)} icon={Wallet} tone="amber" />
        <StatCard label="Paid so far" value={formatCurrency(totalPaid)} icon={Wallet} tone="emerald" />
      </div>

      <ContentCard title="Fees by course" headerAction={<HelpTip text="You can pay the whole balance or part of it. Partial payments reduce your balance immediately once confirmed." />} noPadding>
        {balances.loading && !balances.data && <LoadingState />}
        {balances.error && <div className="p-5"><ErrorState message={balances.error} onRetry={balances.reload} /></div>}
        <ul className="divide-y divide-[#E4DCCB]/60">
          {balances.data?.map((b) => (
            <li key={b.enrollmentId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div>
                <p className="font-medium">{b.courseName}</p>
                <p className="text-xs text-[#374151]">
                  Fee {formatCurrency(b.agreedPrice)} · Paid {formatCurrency(b.paid)} · Balance <strong>{formatCurrency(b.balance)}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge label={BALANCE_STATUS[b.paymentStatus].label} tone={BALANCE_STATUS[b.paymentStatus].tone} />
                {b.balance > 0 && config.data?.onlinePaymentsAvailable && (
                  <Button size="sm" onClick={() => setPaying(b)} data-tour="action-pay-online">Pay online</Button>
                )}
              </div>
            </li>
          ))}
          {balances.data?.length === 0 && <li className="px-5 py-6 text-sm text-[#374151]">No course fees yet.</li>}
        </ul>
      </ContentCard>

      <div className="space-y-3">
        <h3 className="text-base font-semibold">Payment history</h3>
        {history.error && <ErrorState message={history.error} onRetry={history.reload} />}
        {history.loading && !history.data ? <LoadingState /> : history.data && (
          <>
            <DataTable columns={columns} data={history.data.data} keyExtractor={(p) => p.id} emptyTitle="No payments yet" emptyDescription="" />
            <Pagination page={history.data.pagination.page} totalPages={history.data.pagination.totalPages} total={history.data.pagination.total} onPage={setPage} />
          </>
        )}
      </div>

      <PayOnlineModal
        balance={paying}
        config={config.data}
        onClose={() => { setPaying(null); balances.reload(); history.reload(); }}
        onDone={(_p, message, tone) => {
          setPaying(null);
          setFlash({ tone, text: message });
          balances.reload();
          history.reload();
        }}
      />
    </div>
  );
}
