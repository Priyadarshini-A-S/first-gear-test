import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Wallet, Wrench } from 'lucide-react';
import DataTable from '../../components/common/DataTable';
import type { TableColumn } from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import SearchFilterBar from '../../components/common/SearchFilterBar';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import type { BadgeTone } from '../../components/common/StatusBadge';
import { Button, ErrorState, FILTER_SELECT_CLASS, HelpTip, LoadingState, Notice, Pagination, SelectField, TextAreaField, TextField, useFlash } from '../../components/common/ui';
import { useAuth } from '../../context/AuthContext';
import { useApi, useDebounced } from '../../hooks/useApi';
import { ApiError, api, errorMessage } from '../../lib/api';
import { formatCurrency, formatDate, titleCase, todayIso } from '../../lib/format';
import type { MaintenanceRecord, Vehicle } from '../../types/api';

const TYPES = ['PERIODIC_SERVICE', 'OIL_CHANGE', 'BRAKE_REPAIR', 'TYRE_REPLACEMENT', 'ENGINE_REPAIR', 'GENERAL_REPAIR', 'OTHER'];
const STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  SCHEDULED: { label: 'Scheduled', tone: 'sky' },
  IN_PROGRESS: { label: 'In progress', tone: 'amber' },
  COMPLETED: { label: 'Completed', tone: 'emerald' },
  CANCELLED: { label: 'Cancelled', tone: 'slate' },
};

export default function FleetMaintenance() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const [editing, setEditing] = useState<MaintenanceRecord | 'new' | null>(null);
  const { flash, success } = useFlash();
  const { data, loading, error, reload } = useApi(
    () => api.getPaged<MaintenanceRecord>('/vehicles/maintenance/records', { search: q, status, page, pageSize: 25 }) as Promise<{ data: MaintenanceRecord[]; pagination: { page: number; totalPages: number; total: number; pageSize: number }; totals?: { completedCost: number; openJobs: number } }>,
    [q, status, page]
  );

  const columns: TableColumn<MaintenanceRecord>[] = [
    { key: 'vehicle', header: 'Vehicle', render: (m) => <div><p className="font-medium">{m.registrationNumber}</p><p className="text-xs text-[#374151]">{m.vehicleModel}</p></div> },
    { key: 'work', header: 'Work', render: (m) => <div><p>{titleCase(m.maintenanceType)}</p><p className="max-w-xs text-xs text-[#374151]">{m.description}</p></div> },
    { key: 'dates', header: 'Dates', render: (m) => <div className="text-xs"><p>Service: {formatDate(m.serviceDate)}</p>{m.completedDate && <p>Done: {formatDate(m.completedDate)}</p>}{m.nextServiceDate && <p>Next: {formatDate(m.nextServiceDate)}</p>}</div> },
    { key: 'provider', header: 'Provider', render: (m) => m.serviceProvider || '—' },
    { key: 'cost', header: 'Cost', render: (m) => <span className="tabular-nums">{formatCurrency(m.cost)}</span> },
    { key: 'status', header: 'Status', render: (m) => <StatusBadge label={STATUS[m.status].label} tone={STATUS[m.status].tone} /> },
    ...(isAdmin ? [{ key: 'edit', header: '', render: (m: MaintenanceRecord) => <Button size="sm" variant="secondary" onClick={() => setEditing(m)}>Update</Button> }] : []),
  ];

  const totals = (data as unknown as { totals?: { completedCost: number; openJobs: number } })?.totals;
  return (
    <div className="mx-auto max-w-7xl space-y-5" data-tour="page-maintenance">
      <PageHeader title="Maintenance & Servicing" description="Service history and repairs. A vehicle is automatically taken out of service while a job is in progress." actions={isAdmin && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Log maintenance</Button>} />
      {flash}
      {totals && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StatCard label="Open jobs" value={totals.openJobs} icon={Wrench} tone="amber" />
          <StatCard label="Spend on completed work" value={formatCurrency(totals.completedCost)} icon={Wallet} tone="navy" />
        </div>
      )}
      <SearchFilterBar
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search vehicle, work or provider"
        filters={
          <>
            <select aria-label="Status" className={FILTER_SELECT_CLASS} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="">All statuses</option>
              {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </select>
            <HelpTip text="Set a job to In progress to stop the vehicle being booked; it returns to service when no job is in progress." />
          </>
        }
      />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data ? <LoadingState /> : data && (
        <>
          <DataTable columns={columns} data={data.data} keyExtractor={(m) => m.id} emptyTitle="No maintenance records" />
          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
        </>
      )}
      <MaintenanceForm record={editing} onClose={() => setEditing(null)} onSaved={() => { success('Maintenance saved.'); setEditing(null); reload(); }} />
    </div>
  );
}

function MaintenanceForm({ record, onClose, onSaved }: { record: MaintenanceRecord | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const isNew = record === 'new';
  const vehicles = useApi(() => (record ? api.getPaged<Vehicle>('/vehicles', { pageSize: 500 }).then((r) => r.data) : Promise.resolve([])), [Boolean(record)]);
  const blank = { vehicleId: '', maintenanceType: 'PERIODIC_SERVICE', description: '', cost: '0', serviceDate: todayIso(), expectedCompletionDate: '', completedDate: '', nextServiceDate: '', serviceProvider: '', odometerReading: '', status: 'SCHEDULED', remarks: '' };
  const [v, setV] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setErrors({});
    setError('');
    if (record && record !== 'new') {
      setV({
        vehicleId: record.vehicleId, maintenanceType: record.maintenanceType, description: record.description, cost: String(record.cost), serviceDate: record.serviceDate,
        expectedCompletionDate: record.expectedCompletionDate || '', completedDate: record.completedDate || '', nextServiceDate: record.nextServiceDate || '',
        serviceProvider: record.serviceProvider || '', odometerReading: record.odometerReading?.toString() || '', status: record.status, remarks: record.remarks || '',
      });
    } else setV(blank);
  }, [record]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (isNew && !v.vehicleId) return setErrors({ vehicleId: 'Select a vehicle.' });
    setSaving(true);
    setError('');
    const body = {
      maintenanceType: v.maintenanceType, description: v.description, cost: Number(v.cost), serviceDate: v.serviceDate,
      expectedCompletionDate: v.expectedCompletionDate || undefined, completedDate: v.completedDate || undefined, nextServiceDate: v.nextServiceDate || undefined,
      serviceProvider: v.serviceProvider || null, odometerReading: v.odometerReading ? Number(v.odometerReading) : null, status: v.status, remarks: v.remarks || null,
    };
    try {
      if (isNew) await api.post(`/vehicles/${v.vehicleId}/maintenance`, body);
      else await api.patch(`/vehicles/maintenance/${(record as MaintenanceRecord).id}`, body);
      onSaved();
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors());
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal isOpen={Boolean(record)} title={isNew ? 'Log maintenance' : 'Update maintenance'} onClose={onClose} maxWidthClass="max-w-2xl">
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {isNew ? (
            <SelectField label="Vehicle" required value={v.vehicleId} onChange={set('vehicleId')} error={errors.vehicleId}>
              <option value="">Select vehicle</option>
              {(vehicles.data || []).map((x) => <option key={x.id} value={x.id}>{x.registrationNumber} — {x.model}</option>)}
            </SelectField>
          ) : (
            <TextField label="Vehicle" value={(record as MaintenanceRecord)?.registrationNumber || ''} disabled />
          )}
          <SelectField label="Type" value={v.maintenanceType} onChange={set('maintenanceType')}>
            {TYPES.map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}
          </SelectField>
          <div className="sm:col-span-2"><TextField label="Description" required value={v.description} onChange={set('description')} error={errors.description} /></div>
          <TextField label="Service date" type="date" required value={v.serviceDate} onChange={set('serviceDate')} error={errors.serviceDate} />
          <SelectField label="Status" value={v.status} onChange={set('status')}>
            {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </SelectField>
          <TextField label="Expected completion" type="date" value={v.expectedCompletionDate} onChange={set('expectedCompletionDate')} />
          <TextField label="Completed on" type="date" value={v.completedDate} onChange={set('completedDate')} hint="Defaults to today when marked completed." />
          <TextField label="Cost (₹)" type="number" min={0} value={v.cost} onChange={set('cost')} error={errors.cost} />
          <TextField label="Service provider" value={v.serviceProvider} onChange={set('serviceProvider')} />
          <TextField label="Odometer (km)" type="number" min={0} value={v.odometerReading} onChange={set('odometerReading')} />
          <TextField label="Next service due" type="date" value={v.nextServiceDate} onChange={set('nextServiceDate')} />
          <div className="sm:col-span-2"><TextAreaField label="Remarks" rows={2} value={v.remarks} onChange={set('remarks')} /></div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
