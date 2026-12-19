import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { FlaskConical, ShieldCheck } from 'lucide-react';
import Modal from '../common/Modal';
import { Button, Notice, SelectField, TextField } from '../common/ui';
import { errorMessage } from '../../lib/api';
import { cancelOrder, completeSandbox, createOrder, payWithRazorpay } from '../../lib/checkout';
import type { OrderResult } from '../../lib/checkout';
import { formatCurrency } from '../../lib/format';
import type { Balance, Payment, PaymentConfig } from '../../types/api';

interface Props {
  balance: Balance | null;
  config: PaymentConfig | null;
  onClose: () => void;
  onDone: (payment: Payment | null, message: string, tone: 'success' | 'error' | 'info') => void;
}

export default function PayOnlineModal({ balance, config, onClose, onDone }: Props) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'UPI' | 'CARD'>('UPI');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sandboxOrder, setSandboxOrder] = useState<OrderResult | null>(null);

  const available = balance ? Math.max(0, balance.balance - balance.pending) : 0;

  useEffect(() => {
    setAmount(balance ? String(Math.max(0, balance.balance - balance.pending)) : '');
    setError('');
    setSandboxOrder(null);
  }, [balance]);

  const start = async (e: FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!balance) return;
    if (!value || value <= 0) return setError('Enter an amount greater than zero.');
    if (value > available) return setError(`You can pay at most ${formatCurrency(available)}.`);
    if (Math.round(value * 100) !== value * 100) return setError('Use at most two decimal places.');
    setBusy(true);
    setError('');
    try {
      const order = await createOrder(balance.enrollmentId, value, method);
      if (order.checkout.sandbox) {
        setSandboxOrder(order);
        return;
      }
      const result = await payWithRazorpay(order);
      onDone(result.payment, result.pending ? 'Payment received and awaiting gateway confirmation. Your balance will update automatically.' : 'Payment successful. Your receipt is ready to download.', result.pending ? 'info' : 'success');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const simulate = async (outcome: 'success' | 'failure') => {
    if (!sandboxOrder) return;
    setBusy(true);
    try {
      const result = await completeSandbox(sandboxOrder, outcome);
      if (outcome === 'failure') onDone(null, 'Simulated payment failed. No balance was changed.', 'error');
      else onDone(result.payment, 'Sandbox payment verified by the server and recorded as successful.', 'success');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const closeSandbox = async () => {
    if (sandboxOrder) await cancelOrder(sandboxOrder.payment.id, 'Sandbox checkout closed.').catch(() => undefined);
    onClose();
  };

  return (
    <Modal isOpen={Boolean(balance)} title="Pay course fee" subtitle={balance ? `${balance.courseName} · balance ${formatCurrency(balance.balance)}` : undefined} onClose={sandboxOrder ? closeSandbox : onClose} maxWidthClass="max-w-md">
      {!sandboxOrder ? (
        <form onSubmit={start} noValidate className="space-y-4" data-tour="pay-online-form">
          {error && <Notice tone="error">{error}</Notice>}
          {balance && balance.pending > 0 && (
            <Notice tone="warning">{formatCurrency(balance.pending)} is already in a checkout that hasn't finished. It is released automatically after 30 minutes.</Notice>
          )}
          <TextField label="Amount (₹)" type="number" min={1} step="0.01" max={available} value={amount} onChange={(e) => setAmount(e.target.value)} hint={`Pay the full balance or part of it (maximum ${formatCurrency(available)}).`} />
          <SelectField label="Method" value={method} onChange={(e) => setMethod(e.target.value as 'UPI' | 'CARD')}>
            <option value="UPI">UPI</option>
            <option value="CARD">Debit / credit card</option>
          </SelectField>
          <p className="flex items-start gap-1.5 text-xs text-[#374151]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {config?.onlineProvider === 'RAZORPAY'
              ? 'You will pay securely through Razorpay. Your payment is confirmed only after FirstGear verifies it with the gateway.'
              : 'Development sandbox: no real money is charged.'}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={busy}>Continue to pay</Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <Notice tone="warning">
            <p className="flex items-center gap-1.5 font-semibold"><FlaskConical className="h-4 w-4" /> Development payment sandbox</p>
            <p className="mt-1 text-xs">Razorpay keys are not configured, so this simulates the gateway for local testing. The server still verifies a signed result before recording anything. This mode is disabled in production.</p>
          </Notice>
          {error && <Notice tone="error">{error}</Notice>}
          <p className="text-sm">Order {sandboxOrder.checkout.orderId} for <strong>{formatCurrency(sandboxOrder.payment.amount)}</strong> via {sandboxOrder.payment.method}.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={closeSandbox} disabled={busy}>Close</Button>
            <Button variant="danger" onClick={() => simulate('failure')} loading={busy}>Simulate failure</Button>
            <Button onClick={() => simulate('success')} loading={busy}>Simulate success</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
