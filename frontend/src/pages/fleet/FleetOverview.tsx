import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Car, CheckCircle2, Plus, Wrench, XCircle } from 'lucide-react';
import DataTable from '../../components/common/DataTable';
import type { TableColumn } from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import SearchFilterBar from '../../components/common/SearchFilterBar';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import { Button, ErrorState, FILTER_SELECT_CLASS, LoadingState, Notice, SelectField, TextAreaField, TextField, useFlash } from '../../components/common/ui';
import { useAuth } from '../../context/AuthContext';
import { useApi, useDebounced } from '../../hooks/useApi';
import { ApiError, api, errorMessage } from '../../lib/api';
import { VEHICLE_STATUS, formatDate, formatDateTime, titleCase } from '../../lib/format';
import type { Vehicle } from '../../types/api';

export default function FleetOverview() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const q = useDebounced(search);
  const [editing, setEditing] = useState<Vehicle | 'new' | null>(null);
  const { flash, success } = useFlash();
  const { data, loading, error, reload } = useApi(() => api.getPaged<Vehicle>('/vehicles', { search: q, status, vehicleType: type, pageSize: 500 }), [q, status, type]);
  const vehicles = data?.data || [];
  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);

  const columns: TableColumn<Vehicle>[] = [
    { key: 'reg', header: 'Vehicle', render: (v) => <div><p className="font-semibold">{v.registrationNumber}</p><p className="text-xs text-[#374151]">{[v.manufacturer, v.model, v.manufacturingYear].filter(Boolean).join(' ')}</p></div> },
    { key: 'type', header: 'Type', render: (v) => <div><p>{v.vehicleType === 'CAR' ? 'Car' : 'Two-wheeler'}</p><p className="text-xs text-[#374151]">{[titleCase(v.transmission), titleCase(v.fuelType)].filter((x) => x !== '—').join(' · ')}</p></div> },
    { key: 'status', header: 'Status', render: (v) => <div className="flex flex-col gap-1"><StatusBadge label={VEHICLE_STATUS[v.status].label} tone={VEHICLE_STATUS[v.status].tone} dot />{v.inUseNow && <StatusBadge label="In a lesson now" tone="sky" />}</div> },
    { key: 'next', header: 'Next lesson', render: (v) => (v.nextLessonAt ? <div><p className="text-sm">{formatDateTime(v.nextLessonAt)}</p><p className="text-xs text-[#374151]">{v.upcomingLessons} upcoming</p></div> : '—') },
    { key: 'service', header: 'Service', render: (v) => <div className="text-xs"><p>Last: {formatDate(v.lastServiceDate)}</p><p>Next: {formatDate(v.nextServiceDate)}</p></div> },
    {
      key: 'docs',
      header: 'Insurance / documents',
      render: (v) => {
        const d = v.earliestDocumentExpiry || v.insuranceExpiry;
        const tone = d < today ? 'rose' : d <= soon ? 'amber' : 'emerald';
        return <StatusBadge label={`${d < today ? 'Expired' : 'Expires'} ${formatDate(d)}`} tone={tone} />;
      },
    },
    { key: 'odo', header: 'Odometer', render: (v) => (v.odometerReading != null ? `${v.odometerReading.toLocaleString('en-IN')} km` : '—') },
    ...(isAdmin ? [{ key: 'edit', header: '', render: (v: Vehicle) => <Button size="sm" variant="secondary" onClick={() => setEditing(v)}>Edit</Button> }] : []),
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5" data-tour="page-fleet">
      <PageHeader title="Vehicles" description="Training fleet, availability, servicing and document expiry. Only vehicles in service can be booked for lessons." actions={isAdmin && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add vehicle</Button>} />
      {flash}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total vehicles" value={vehicles.length} icon={Car} tone="navy" />
        <StatCard label="In service" value={vehicles.filter((v) => v.status === 'IN_SERVICE').length} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Under maintenance" value={vehicles.filter((v) => v.status === 'MAINTENANCE').length} icon={Wrench} tone="amber" />
        <StatCard label="Documents expiring ≤30 days" value={vehicles.filter((v) => (v.earliestDocumentExpiry || v.insuranceExpiry) <= soon).length} icon={XCircle} tone="rose" />
      </div>
      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search registration, make or model"
        filters={
          <>
            <select aria-label="Status" className={FILTER_SELECT_CLASS} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {Object.entries(VEHICLE_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
            <select aria-label="Type" className={FILTER_SELECT_CLASS} value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All types</option>
              <option value="CAR">Cars</option>
              <option value="TWO_WHEELER">Two-wheelers</option>
            </select>
          </>
        }
      />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data ? <LoadingState /> : <DataTable columns={columns} data={vehicles} keyExtractor={(v) => v.id} emptyTitle="No vehicles found" />}
      <VehicleForm vehicle={editing} onClose={() => setEditing(null)} onSaved={(msg) => { success(msg); setEditing(null); reload(); }} />
    </div>
  );
}

function VehicleForm({ vehicle, onClose, onSaved }: { vehicle: Vehicle | 'new' | null; onClose: () => void; onSaved: (msg: string) => void }) {
  const isNew = vehicle === 'new';
  const blank = { registrationNumber: '', vehicleType: 'CAR', model: '', manufacturer: '', manufacturingYear: '', fuelType: '', transmission: '', purchaseDate: '', odometerReading: '', status: 'IN_SERVICE', insuranceProvider: '', insuranceExpiry: '', notes: '' };
  const [v, setV] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setErrors({});
    setError('');
    if (vehicle && vehicle !== 'new') {
      setV({
        registrationNumber: vehicle.registrationNumber, vehicleType: vehicle.vehicleType, model: vehicle.model, manufacturer: vehicle.manufacturer || '',
        manufacturingYear: vehicle.manufacturingYear?.toString() || '', fuelType: vehicle.fuelType || '', transmission: vehicle.transmission || '',
        purchaseDate: vehicle.purchaseDate || '', odometerReading: vehicle.odometerReading?.toString() || '', status: vehicle.status,
        insuranceProvider: vehicle.insuranceProvider || '', insuranceExpiry: vehicle.insuranceExpiry, notes: vehicle.notes || '',
      });
    } else setV(blank);
  }, [vehicle]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const body = {
      ...v,
      manufacturer: v.manufacturer || null,
      manufacturingYear: v.manufacturingYear ? Number(v.manufacturingYear) : null,
      fuelType: v.fuelType || null,
      transmission: v.transmission || null,
      purchaseDate: v.purchaseDate || undefined,
      odometerReading: v.odometerReading ? Number(v.odometerReading) : null,
      insuranceProvider: v.insuranceProvider || null,
      notes: v.notes || null,
    };
    try {
      if (isNew) await api.post('/vehicles', body);
      else await api.patch(`/vehicles/${(vehicle as Vehicle).id}`, body);
      onSaved(isNew ? 'Vehicle added.' : 'Vehicle updated.');
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors());
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal isOpen={Boolean(vehicle)} title={isNew ? 'Add vehicle' : `Edit ${(vehicle as Vehicle)?.registrationNumber}`} onClose={onClose} maxWidthClass="max-w-2xl">
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="Registration number" required value={v.registrationNumber} onChange={set('registrationNumber')} error={errors.registrationNumber} />
          <SelectField label="Type" value={v.vehicleType} onChange={set('vehicleType')}>
            <option value="CAR">Car</option>
            <option value="TWO_WHEELER">Two-wheeler</option>
          </SelectField>
          <TextField label="Manufacturer" value={v.manufacturer} onChange={set('manufacturer')} />
          <TextField label="Model" required value={v.model} onChange={set('model')} error={errors.model} />
          <TextField label="Year" type="number" min={1980} max={2100} value={v.manufacturingYear} onChange={set('manufacturingYear')} error={errors.manufacturingYear} />
          <SelectField label="Fuel" value={v.fuelType} onChange={set('fuelType')}>
            <option value="">—</option>
            {['PETROL', 'DIESEL', 'ELECTRIC', 'CNG', 'HYBRID'].map((f) => <option key={f} value={f}>{titleCase(f)}</option>)}
          </SelectField>
          <SelectField label="Transmission" value={v.transmission} onChange={set('transmission')}>
            <option value="">—</option>
            <option value="MANUAL">Manual</option>
            <option value="AUTOMATIC">Automatic</option>
          </SelectField>
          <TextField label="Purchase date" type="date" value={v.purchaseDate} onChange={set('purchaseDate')} />
          <TextField label="Odometer (km)" type="number" min={0} value={v.odometerReading} onChange={set('odometerReading')} />
          <SelectField label="Status" value={v.status} onChange={set('status')} hint="Out of service or retired vehicles cannot have upcoming lessons.">
            {Object.entries(VEHICLE_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </SelectField>
          <TextField label="Insurance provider" value={v.insuranceProvider} onChange={set('insuranceProvider')} />
          <TextField label="Insurance expiry" type="date" required value={v.insuranceExpiry} onChange={set('insuranceExpiry')} error={errors.insuranceExpiry} />
          <div className="sm:col-span-2"><TextAreaField label="Notes" rows={2} value={v.notes} onChange={set('notes')} /></div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
