import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import Modal from '../common/Modal';
import { Button, Notice, SelectField, TextAreaField, TextField } from '../common/ui';
import { useApi, useDebounced } from '../../hooks/useApi';
import { ApiError, api, errorMessage, newIdempotencyKey } from '../../lib/api';
import { formatCurrency } from '../../lib/format';
import type { Balance, Payment } from '../../types/api';

interface Props {
  isOpen: boolean;
  preset?: Balance | null;
  onClose: () => void;
  onSaved: (payment: Payment) => void;
}

/** Records a payment taken at the desk (cash, card machine or UPI QR). */
export default function RecordPaymentModal({ isOpen, preset, onClose, onSaved }: Props) {
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [enrollmentId, setEnrollmentId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'CASH' | 'CARD' | 'UPI'>('CASH');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  // One key per opened form: double-clicks or retries never create two payments.
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey('desk'));

  useEffect(() => {
    if (!isOpen) return;
    setIdempotencyKey(newIdempotencyKey('desk'));
    setEnrollmentId(preset?.enrollmentId || '');
    setSearch(preset?.learnerName || '');
    setAmount(preset ? String(preset.balance) : '');
    setMethod('CASH');
    setReference('');
    setNotes('');
    setErrors({});
    setError('');
  }, [isOpen, preset]);

  const balances = useApi(
    () => (isOpen ? api.getPaged<Balance>('/payments/balances', { search: q, onlyOutstanding: true, pageSize: 30 }).then((r) => r.data) : Promise.resolve([])),
    [isOpen, q]
  );
  const options = useMemo(() => {
    const list = balances.data || [];
    return preset && !list.find((b) => b.enrollmentId === preset.enrollmentId) ? [preset, ...list] : list;
  }, [balances.data, preset]);
  const selected = options.find((b) => b.enrollmentId === enrollmentId) || null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const value = Number(amount);
    const next: Record<string, string> = {};
    if (!selected) next.enrollmentId = 'Choose the learner and course.';
    if (!value || value <= 0) next.amount = 'Enter an amount greater than zero.';
    else if (selected && value > selected.balance - selected.pending) next.amount = `Maximum is ${formatCurrency(selected.balance - selected.pending)}.`;
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const res = await api.post<Payment>('/payments/offline', { enrollmentId, amount: value, method, idempotencyKey, reference: reference || undefined, notes: notes || undefined });
      onSaved(res.data);
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors());
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} title="Record payment" subtitle="For money received at the office. Online payments are recorded automatically." onClose={onClose} maxWidthClass="max-w-lg">
      <form onSubmit={submit} noValidate className="space-y-4" data-tour="record-payment-form">
        {error && <Notice tone="error">{error}</Notice>}
        <TextField label="Find learner" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or email" />
        <SelectField label="Learner & course" required value={enrollmentId} onChange={(e) => { setEnrollmentId(e.target.value); const b = options.find((x) => x.enrollmentId === e.target.value); if (b) setAmount(String(b.balance - b.pending)); }} error={errors.enrollmentId} hint="Only enrollments with an outstanding balance are listed.">
          <option value="">{balances.loading ? 'Searching…' : 'Select'}</option>
          {options.map((b) => (
            <option key={b.enrollmentId} value={b.enrollmentId}>
              {b.learnerName} — {b.courseName} (balance {formatCurrency(b.balance)})
            </option>
          ))}
        </SelectField>
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Amount (₹)" type="number" min={1} step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} error={errors.amount} />
          <SelectField label="Method" value={method} onChange={(e) => setMethod(e.target.value as 'CASH' | 'CARD' | 'UPI')}>
            <option value="CASH">Cash</option>
            <option value="CARD">Card (machine)</option>
            <option value="UPI">UPI (QR at desk)</option>
          </SelectField>
        </div>
        <TextField label="Reference (optional)" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Card slip / UPI reference number" maxLength={100} />
        <TextAreaField label="Notes (optional)" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Record payment</Button>
        </div>
      </form>
    </Modal>
  );
}
