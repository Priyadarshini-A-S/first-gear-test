import { useState } from 'react';
import { AlertCircle, Banknote, Download, PlusCircle, RotateCcw, Wallet } from 'lucide-react';
import ContentCard from '../components/common/ContentCard';
import DataTable from '../components/common/DataTable';
import type { TableColumn } from '../components/common/DataTable';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import { Button, ConfirmDialog, ErrorState, FILTER_SELECT_CLASS, HelpTip, LoadingState, Notice, Pagination, Tabs, TextAreaField, useFlash } from '../components/common/ui';
import RecordPaymentModal from '../components/payments/RecordPaymentModal';
import { useAuth } from '../context/AuthContext';
import { useApi, useDebounced } from '../hooks/useApi';
import { api, errorMessage } from '../lib/api';
import { BALANCE_STATUS, PAYMENT_STATUS, formatCurrency, formatDate, formatDateTime } from '../lib/format';
import type { Balance, Payment, PaymentConfig } from '../types/api';

type View = 'transactions' | 'balances';

interface Summary {
  collected: number;
  collectedThisMonth: number;
  refunded: number;
  pendingCount: number;
  failedCount: number;
  outstanding: number;
  learnersWithBalance: number;
  byMethod: Array<{ method: string; count: number; amount: number }>;
  monthly: Array<{ month: string; amount: number }>;
}

export default function Payments() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [view, setView] = useState<View>('transactions');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [method, setMethod] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const [recordOpen, setRecordOpen] = useState(false);
  const [preset, setPreset] = useState<Balance | null>(null);
  const [refunding, setRefunding] = useState<Payment | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [busy, setBusy] = useState(false);
  const { flash, success, error: flashError } = useFlash();

  const config = useApi(() => api.get<PaymentConfig>('/payments/config'), []);
  const summary = useApi(() => api.get<Summary>('/payments/summary'), []);
  const txns = useApi(
    () => (view === 'transactions' ? api.getPaged<Payment>('/payments', { search: q, status, method, from, to, page, pageSize: 25 }) : Promise.resolve(null)),
    [view, q, status, method, from, to, page]
  );
  const balances = useApi(
    () => (view === 'balances' ? api.getPaged<Balance>('/payments/balances', { search: q, onlyOutstanding: true, page, pageSize: 25 }) : Promise.resolve(null)),
    [view, q, page]
  );

  const reloadAll = () => {
    summary.reload();
    txns.reload();
    balances.reload();
  };

  const download = async (p: Payment) => {
    try {
      await api.download(`/payments/${p.id}/receipt`, `${p.receiptNumber}.pdf`);
    } catch (err) {
      flashError(errorMessage(err));
    }
  };

  const refund = async () => {
    if (!refunding) return;
    setBusy(true);
    try {
      await api.post(`/payments/${refunding.id}/refund`, { reason: refundReason });
      success(`Refunded ${formatCurrency(refunding.amount)} to ${refunding.learnerName}.`);
      setRefunding(null);
      setRefundReason('');
      reloadAll();
    } catch (err) {
      flashError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const txnColumns: TableColumn<Payment>[] = [
    { key: 'date', header: 'Date', render: (p) => <span className="tabular-nums text-sm">{formatDateTime(p.paymentDate)}</span> },
    { key: 'learner', header: 'Learner', render: (p) => <div><p className="font-medium">{p.learnerName}</p><p className="text-xs text-[#374151]">{p.courseName}</p></div> },
    { key: 'amount', header: 'Amount', render: (p) => <span className="font-semibold tabular-nums">{formatCurrency(p.amount)}</span> },
    { key: 'method', header: 'Method', render: (p) => <div><p>{p.method}</p><p className="text-xs text-[#374151]">{p.provider === 'OFFLINE' ? 'Desk' : p.provider === 'DEV_SANDBOX' ? 'Sandbox' : p.provider === 'RAZORPAY' ? 'Razorpay' : 'Imported'}</p></div> },
    { key: 'txn', header: 'Transaction', render: (p) => <div><code className="text-xs">{p.transactionId}</code>{p.recordedBy && <p className="text-xs text-[#374151]">by {p.recordedBy}</p>}</div> },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <div>
          <StatusBadge label={PAYMENT_STATUS[p.status].label} tone={PAYMENT_STATUS[p.status].tone} />
          {p.status === 'FAILED' && p.failureReason && <p className="mt-1 max-w-[12rem] text-xs text-[#374151]">{p.failureReason}</p>}
          {p.status === 'REFUNDED' && p.refundReason && <p className="mt-1 max-w-[12rem] text-xs text-[#374151]">{p.refundReason}</p>}
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (p) => (
        <div className="flex gap-1.5">
          {p.hasReceipt && <Button size="sm" variant="secondary" icon={<Download className="h-3.5 w-3.5" />} onClick={() => download(p)} aria-label={`Download receipt ${p.receiptNumber}`}>Receipt</Button>}
          {isAdmin && p.status === 'SUCCESS' && <Button size="sm" variant="ghost" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => setRefunding(p)}>Refund</Button>}
        </div>
      ),
    },
  ];

  const balanceColumns: TableColumn<Balance>[] = [
    { key: 'learner', header: 'Learner', render: (b) => <div><p className="font-medium">{b.learnerName}</p><p className="text-xs text-[#374151]">Enrolled {formatDate(b.enrolledAt)}</p></div> },
    { key: 'course', header: 'Course', render: (b) => b.courseName },
    { key: 'fee', header: 'Fee', render: (b) => <span className="tabular-nums">{formatCurrency(b.agreedPrice)}</span> },
    { key: 'paid', header: 'Paid', render: (b) => <span className="tabular-nums">{formatCurrency(b.paid)}</span> },
    { key: 'balance', header: 'Balance', render: (b) => <span className="font-semibold tabular-nums">{formatCurrency(b.balance)}</span> },
    { key: 'status', header: 'Status', render: (b) => <StatusBadge label={BALANCE_STATUS[b.paymentStatus].label} tone={BALANCE_STATUS[b.paymentStatus].tone} /> },
    { key: 'last', header: 'Last payment', render: (b) => (b.lastPaidAt ? formatDate(b.lastPaidAt) : '—') },
    { key: 'act', header: '', render: (b) => <Button size="sm" onClick={() => { setPreset(b); setRecordOpen(true); }}>Record</Button> },
  ];

  const s = summary.data;
  const page$ = view === 'transactions' ? txns : balances;

  return (
    <div className="mx-auto max-w-7xl space-y-5" data-tour="page-payments">
      <PageHeader
        title="Payments"
        description="Course fee collections, outstanding balances, refunds and receipts."
        actions={<Button data-tour="action-record-payment" icon={<PlusCircle className="h-4 w-4" />} onClick={() => { setPreset(null); setRecordOpen(true); }}>Record payment</Button>}
      />
      {flash}
      {config.data?.devMode && (
        <Notice tone="warning">Online payments are running in the <strong>development sandbox</strong> (Razorpay keys not configured). Sandbox payments are labelled “Sandbox”.</Notice>
      )}
      {config.data && !config.data.onlinePaymentsAvailable && <Notice tone="info">{config.data.message}</Notice>}

      {summary.error && <ErrorState message={summary.error} onRetry={summary.reload} />}
      {s && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" data-tour="payments-summary">
          <StatCard label="Collected (all time)" value={formatCurrency(s.collected)} detail={s.byMethod.map((m) => `${m.method} ${formatCurrency(m.amount)}`).join(' · ')} icon={Banknote} tone="emerald" />
          <StatCard label="Collected this month" value={formatCurrency(s.collectedThisMonth)} icon={Wallet} tone="teal" />
          <StatCard label="Outstanding" value={formatCurrency(s.outstanding)} detail={`${s.learnersWithBalance} enrollments with a balance`} icon={AlertCircle} tone="amber" />
          <StatCard label="Refunded" value={formatCurrency(s.refunded)} detail={`${s.pendingCount} pending · ${s.failedCount} failed`} icon={RotateCcw} tone="navy" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Tabs ariaLabel="Payments view" value={view} onChange={(v) => { setView(v); setPage(1); }} tabs={[{ value: 'transactions', label: 'Transactions' }, { value: 'balances', label: 'Outstanding balances' }]} />
        <HelpTip text="Transactions lists every payment attempt. Outstanding balances lists enrollments that still owe money, so you can record what was paid at the desk." />
      </div>

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder={view === 'transactions' ? 'Search learner, transaction or receipt number' : 'Search learner'}
        filters={
          view === 'transactions' && (
            <>
              <label className="sr-only" htmlFor="p-status">Status</label>
              <select id="p-status" className={FILTER_SELECT_CLASS} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
                <option value="">All statuses</option>
                {Object.entries(PAYMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
              <label className="sr-only" htmlFor="p-method">Method</label>
              <select id="p-method" className={FILTER_SELECT_CLASS} value={method} onChange={(e) => { setMethod(e.target.value); setPage(1); }}>
                <option value="">All methods</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="UPI">UPI</option>
              </select>
              <label className="sr-only" htmlFor="p-from">From</label>
              <input id="p-from" type="date" className={FILTER_SELECT_CLASS} value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
              <label className="sr-only" htmlFor="p-to">To</label>
              <input id="p-to" type="date" className={FILTER_SELECT_CLASS} value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
            </>
          )
        }
      />

      {page$.error && <ErrorState message={page$.error} onRetry={page$.reload} />}
      {page$.loading && !page$.data ? (
        <LoadingState />
      ) : view === 'transactions' && txns.data ? (
        <>
          <DataTable columns={txnColumns} data={txns.data.data} keyExtractor={(p) => p.id} emptyTitle="No payments match these filters" />
          <Pagination page={txns.data.pagination.page} totalPages={txns.data.pagination.totalPages} total={txns.data.pagination.total} onPage={setPage} />
        </>
      ) : view === 'balances' && balances.data ? (
        <>
          <DataTable columns={balanceColumns} data={balances.data.data} keyExtractor={(b) => b.enrollmentId} emptyTitle="No outstanding balances" emptyDescription="Every enrollment is fully paid." />
          <Pagination page={balances.data.pagination.page} totalPages={balances.data.pagination.totalPages} total={balances.data.pagination.total} onPage={setPage} />
        </>
      ) : null}

      {s && s.monthly.length > 0 && (
        <ContentCard title="Collections by month" subtitle="Successful payments, last 12 months">
          <div className="flex h-40 items-end gap-2" role="img" aria-label={`Monthly collections: ${s.monthly.map((m) => `${m.month} ${formatCurrency(m.amount)}`).join(', ')}`}>
            {s.monthly.map((m) => {
              const max = Math.max(...s.monthly.map((x) => x.amount)) || 1;
              return (
                <div key={m.month} className="flex flex-1 flex-col items-center gap-1" title={`${m.month}: ${formatCurrency(m.amount)}`}>
                  <div className="w-full rounded-t-md bg-[#B46A72]" style={{ height: `${(m.amount / max) * 120}px` }} />
                  <span className="text-[10px] text-[#374151]">{m.month.slice(2)}</span>
                </div>
              );
            })}
          </div>
        </ContentCard>
      )}

      <RecordPaymentModal
        isOpen={recordOpen}
        preset={preset}
        onClose={() => setRecordOpen(false)}
        onSaved={(p) => {
          setRecordOpen(false);
          success(`Recorded ${formatCurrency(p.amount)} from ${p.learnerName}. Receipt ${p.receiptNumber}.`);
          reloadAll();
        }}
      />
      <ConfirmDialog
        isOpen={Boolean(refunding)}
        title="Refund payment"
        tone="danger"
        confirmLabel="Refund"
        loading={busy}
        onConfirm={refund}
        onClose={() => setRefunding(null)}
        message={
          refunding && (
            <p>
              Refund {formatCurrency(refunding.amount)} paid by {refunding.learnerName} ({refunding.transactionId})?{' '}
              {refunding.provider === 'RAZORPAY' ? 'The money is returned through Razorpay.' : 'Return the money to the learner in person; this records the refund.'} The learner's balance goes back up by this amount.
            </p>
          )
        }
      >
        <TextAreaField label="Reason" required rows={2} value={refundReason} onChange={(e) => setRefundReason(e.target.value)} maxLength={500} />
      </ConfirmDialog>
    </div>
  );
}
