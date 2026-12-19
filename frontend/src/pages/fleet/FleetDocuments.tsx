import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus } from 'lucide-react';
import DataTable from '../../components/common/DataTable';
import type { TableColumn } from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import SearchFilterBar from '../../components/common/SearchFilterBar';
import StatusBadge from '../../components/common/StatusBadge';
import type { BadgeTone } from '../../components/common/StatusBadge';
import { Button, ConfirmDialog, ErrorState, FILTER_SELECT_CLASS, LoadingState, Notice, SelectField, TextAreaField, TextField, useFlash } from '../../components/common/ui';
import { useAuth } from '../../context/AuthContext';
import { useApi, useDebounced } from '../../hooks/useApi';
import { ApiError, api, errorMessage } from '../../lib/api';
import { formatDate } from '../../lib/format';
import type { Vehicle, VehicleDocument } from '../../types/api';

const DOC_TYPES: Record<string, string> = {
  INSURANCE: 'Insurance',
  REGISTRATION: 'Registration certificate',
  PUC: 'Pollution under control (PUC)',
  FITNESS: 'Fitness certificate',
  PERMIT: 'Permit',
  OTHER: 'Other',
};
const VALIDITY: Record<string, { label: string; tone: BadgeTone }> = {
  VALID: { label: 'Valid', tone: 'emerald' },
  EXPIRING_SOON: { label: 'Expiring ≤30 days', tone: 'amber' },
  EXPIRED: { label: 'Expired', tone: 'rose' },
  NO_EXPIRY: { label: 'No expiry', tone: 'slate' },
};

export default function FleetDocuments() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [search, setSearch] = useState('');
  const [validity, setValidity] = useState('');
  const q = useDebounced(search);
  const [editing, setEditing] = useState<VehicleDocument | 'new' | null>(null);
  const [deleting, setDeleting] = useState<VehicleDocument | null>(null);
  const [busy, setBusy] = useState(false);
  const { flash, success, error: flashError } = useFlash();
  const { data, loading, error, reload } = useApi(() => api.get<VehicleDocument[]>('/vehicles/documents/all', { search: q, validity }), [q, validity]);

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.del(`/vehicles/documents/${deleting.id}`);
      success('Document removed.');
      setDeleting(null);
      reload();
    } catch (err) {
      flashError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const columns: TableColumn<VehicleDocument>[] = [
    { key: 'vehicle', header: 'Vehicle', render: (d) => <div><p className="font-medium">{d.registrationNumber}</p><p className="text-xs text-[#374151]">{d.vehicleModel}</p></div> },
    { key: 'type', header: 'Document', render: (d) => <div><p>{DOC_TYPES[d.documentType]}</p><p className="text-xs text-[#374151]">{d.documentNumber}</p></div> },
    { key: 'issue', header: 'Issued', render: (d) => formatDate(d.issueDate) },
    { key: 'expiry', header: 'Expires', render: (d) => <div><p>{formatDate(d.expiryDate)}</p>{d.daysToExpiry !== null && <p className="text-xs text-[#374151]">{d.daysToExpiry < 0 ? `${-d.daysToExpiry} days ago` : `in ${d.daysToExpiry} days`}</p>}</div> },
    { key: 'validity', header: 'Validity', render: (d) => <StatusBadge label={VALIDITY[d.validity].label} tone={VALIDITY[d.validity].tone} dot /> },
    ...(isAdmin ? [{ key: 'act', header: '', render: (d: VehicleDocument) => <div className="flex gap-1.5"><Button size="sm" variant="secondary" onClick={() => setEditing(d)}>Edit</Button><Button size="sm" variant="ghost" onClick={() => setDeleting(d)}>Remove</Button></div> }] : []),
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5" data-tour="page-documents">
      <PageHeader title="Document Tracking" description="Insurance, registration, PUC, fitness and permit validity for every vehicle." actions={isAdmin && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add document</Button>} />
      {flash}
      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search vehicle or document number"
        filters={
          <select aria-label="Validity" className={FILTER_SELECT_CLASS} value={validity} onChange={(e) => setValidity(e.target.value)}>
            <option value="">All</option>
            {Object.entries(VALIDITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        }
      />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data ? <LoadingState /> : <DataTable columns={columns} data={data || []} keyExtractor={(d) => d.id} emptyTitle="No documents" />}
      <DocumentForm doc={editing} onClose={() => setEditing(null)} onSaved={() => { success('Document saved.'); setEditing(null); reload(); }} />
      <ConfirmDialog isOpen={Boolean(deleting)} title="Remove document" tone="danger" confirmLabel="Remove" loading={busy} onConfirm={remove} onClose={() => setDeleting(null)} message={deleting && <p>Remove {DOC_TYPES[deleting.documentType]} {deleting.documentNumber} for {deleting.registrationNumber}?</p>} />
    </div>
  );
}

function DocumentForm({ doc, onClose, onSaved }: { doc: VehicleDocument | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const isNew = doc === 'new';
  const vehicles = useApi(() => (doc ? api.getPaged<Vehicle>('/vehicles', { pageSize: 500 }).then((r) => r.data) : Promise.resolve([])), [Boolean(doc)]);
  const blank = { vehicleId: '', documentType: 'INSURANCE', documentNumber: '', issueDate: '', expiryDate: '', notes: '' };
  const [v, setV] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setErrors({});
    setError('');
    if (doc && doc !== 'new') setV({ vehicleId: doc.vehicleId, documentType: doc.documentType, documentNumber: doc.documentNumber, issueDate: doc.issueDate || '', expiryDate: doc.expiryDate || '', notes: doc.notes || '' });
    else setV(blank);
  }, [doc]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (isNew && !v.vehicleId) return setErrors({ vehicleId: 'Select a vehicle.' });
    setSaving(true);
    setError('');
    const body = { documentType: v.documentType, documentNumber: v.documentNumber, issueDate: v.issueDate || undefined, expiryDate: v.expiryDate || undefined, notes: v.notes || null };
    try {
      if (isNew) await api.post(`/vehicles/${v.vehicleId}/documents`, body);
      else await api.patch(`/vehicles/documents/${(doc as VehicleDocument).id}`, body);
      onSaved();
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors());
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal isOpen={Boolean(doc)} title={isNew ? 'Add document' : 'Edit document'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        {isNew ? (
          <SelectField label="Vehicle" required value={v.vehicleId} onChange={set('vehicleId')} error={errors.vehicleId}>
            <option value="">Select vehicle</option>
            {(vehicles.data || []).map((x) => <option key={x.id} value={x.id}>{x.registrationNumber} — {x.model}</option>)}
          </SelectField>
        ) : (
          <TextField label="Vehicle" value={(doc as VehicleDocument)?.registrationNumber || ''} disabled />
        )}
        <div className="grid grid-cols-2 gap-4">
          <SelectField label="Document type" value={v.documentType} onChange={set('documentType')}>
            {Object.entries(DOC_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </SelectField>
          <TextField label="Document number" required value={v.documentNumber} onChange={set('documentNumber')} error={errors.documentNumber} />
          <TextField label="Issue date" type="date" value={v.issueDate} onChange={set('issueDate')} />
          <TextField label="Expiry date" type="date" value={v.expiryDate} onChange={set('expiryDate')} error={errors.expiryDate} hint="Insurance expiry also updates the vehicle record." />
        </div>
        <TextAreaField label="Notes" rows={2} value={v.notes} onChange={set('notes')} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
