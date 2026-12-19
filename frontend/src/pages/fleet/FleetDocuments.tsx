import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileCheck2,
  FileText,
  Pencil,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import { DocumentValidityBadge } from '../../components/fleet/FleetBadges';
import {
  getDocumentValidity,
  getTodayDateStr,
  loadFleetDocuments,
  loadFleetVehicles,
  saveFleetDocuments,
} from '../../data/fleetStore';
import type {
  DocumentValidityStatus,
  FleetDocumentRecord,
  FleetDocumentType,
} from '../../types/fleet';

interface DocumentFormState {
  vehicleId: string;
  documentType: FleetDocumentType;
  documentNumber: string;
  issueDate: string;
  expiryDate: string;
  fileName: string;
  notes: string;
}

const DOC_TYPES: FleetDocumentType[] = [
  'Insurance',
  'Registration Certificate',
  'Pollution Under Control Certificate',
  'Fitness Certificate',
  'Permit',
  'Other',
];

export default function FleetDocuments() {
  const vehicles = useMemo(() => loadFleetVehicles(), []);
  const vehicleMap = useMemo(
    () => new Map(vehicles.map((v) => [v.id, v])),
    [vehicles]
  );

  const [documents, setDocuments] =
    useState<FleetDocumentRecord[]>(loadFleetDocuments);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | FleetDocumentType>('ALL');
  const [validityFilter, setValidityFilter] = useState<
    'ALL' | DocumentValidityStatus
  >('ALL');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<FleetDocumentRecord | null>(null);
  const [viewing, setViewing] = useState<FleetDocumentRecord | null>(null);
  const [formError, setFormError] = useState('');

  const emptyDocForm = (): DocumentFormState => ({
    vehicleId: vehicles[0]?.id || '',
    documentType: 'Insurance',
    documentNumber: '',
    issueDate: getTodayDateStr(),
    expiryDate: '',
    fileName: '',
    notes: '',
  });

  const [form, setForm] = useState<DocumentFormState>(emptyDocForm);

  const today = getTodayDateStr();

  const stats = useMemo(() => {
    let valid = 0;
    let expiringSoon = 0;
    let expired = 0;
    for (const d of documents) {
      const v = getDocumentValidity(d.expiryDate, today);
      if (v.status === 'Valid') valid += 1;
      else if (v.status === 'Expiring Soon') expiringSoon += 1;
      else expired += 1;
    }
    return { total: documents.length, valid, expiringSoon, expired };
  }, [documents, today]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      if (typeFilter !== 'ALL' && d.documentType !== typeFilter) return false;
      const val = getDocumentValidity(d.expiryDate, today);
      if (validityFilter !== 'ALL' && val.status !== validityFilter) {
        return false;
      }
      if (!q) return true;
      const v = vehicleMap.get(d.vehicleId);
      return (
        d.documentNumber.toLowerCase().includes(q) ||
        d.documentType.toLowerCase().includes(q) ||
        (v?.name.toLowerCase().includes(q) ?? false) ||
        (v?.registrationNumber.toLowerCase().includes(q) ?? false)
      );
    });
  }, [documents, typeFilter, validityFilter, search, today, vehicleMap]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyDocForm());
    setFormError('');
    setIsFormOpen(true);
  };

  const openEdit = (d: FleetDocumentRecord) => {
    setEditing(d);
    setForm({
      vehicleId: d.vehicleId,
      documentType: d.documentType,
      documentNumber: d.documentNumber,
      issueDate: d.issueDate,
      expiryDate: d.expiryDate,
      fileName: d.fileName || '',
      notes: d.notes || '',
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (
      !form.vehicleId ||
      !form.documentNumber.trim() ||
      !form.issueDate ||
      !form.expiryDate
    ) {
      setFormError(
        'Vehicle, document number, issue date, and expiry date are required.'
      );
      return;
    }
    if (form.expiryDate < form.issueDate) {
      setFormError('Expiry date cannot be earlier than issue date.');
      return;
    }

    let next: FleetDocumentRecord[];
    if (editing) {
      next = documents.map((d) =>
        d.id === editing.id
          ? {
              ...d,
              vehicleId: form.vehicleId,
              documentType: form.documentType,
              documentNumber: form.documentNumber.trim(),
              issueDate: form.issueDate,
              expiryDate: form.expiryDate,
              fileName: form.fileName || undefined,
              notes: form.notes.trim() || undefined,
            }
          : d
      );
    } else {
      const created: FleetDocumentRecord = {
        id: `DOC-${600 + documents.length + 1}`,
        vehicleId: form.vehicleId,
        documentType: form.documentType,
        documentNumber: form.documentNumber.trim(),
        issueDate: form.issueDate,
        expiryDate: form.expiryDate,
        fileName: form.fileName || undefined,
        notes: form.notes.trim() || undefined,
      };
      next = [created, ...documents];
    }

    saveFleetDocuments(next);
    setDocuments(next);
    setIsFormOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Document Tracking"
        description="Monitor vehicle insurance, RC, PUC, fitness certificates, and permits with expiry alerts."
        actions={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-xl bg-[#B46A72] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9C565E] transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="h-4 w-4" />
            Add Document
          </button>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center gap-3 rounded-2xl border border-[#2D3A47]/12 bg-white p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF7E6] text-[#2D3A47]">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/70">
              Total Documents
            </div>
            <div className="text-xl font-bold text-[#2D3A47]">
              {stats.total}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[#A8B58A]/35 bg-[#A8B58A]/20 p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-700">
            <FileCheck2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/70">Valid</div>
            <div className="text-xl font-bold text-[#2D3A47]">
              {stats.valid}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[#B46A72]/25 bg-[#F7C8D3]/35 p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#B46A72]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/70">
              Expiring Soon (≤30d)
            </div>
            <div className="text-xl font-bold text-[#2D3A47]">
              {stats.expiringSoon}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-rose-700">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#2D3A47]/70">
              Expired
            </div>
            <div className="text-xl font-bold text-[#2D3A47]">
              {stats.expired}
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#2D3A47]/12 bg-white p-4 shadow-xs md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2D3A47]/55" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by vehicle, registration #, or document number..."
            className="w-full rounded-xl border border-[#2D3A47]/15 bg-[#FFF7E6]/45 py-2.5 pl-10 pr-4 text-sm text-[#2D3A47] placeholder-[#2D3A47]/55 focus:border-[#B46A72] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as 'ALL' | FleetDocumentType)
            }
            aria-label="Filter by document type"
            className="rounded-xl border border-[#2D3A47]/15 bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
          >
            <option value="ALL">All Document Types</option>
            {DOC_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={validityFilter}
            onChange={(e) =>
              setValidityFilter(
                e.target.value as 'ALL' | DocumentValidityStatus
              )
            }
            aria-label="Filter by validity status"
            className="rounded-xl border border-[#2D3A47]/15 bg-white px-3 py-2 text-sm text-[#2D3A47] focus:border-[#B46A72] focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Valid">Valid</option>
            <option value="Expiring Soon">Expiring Soon</option>
            <option value="Expired">Expired</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-[#2D3A47]/12 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#2D3A47]/10 bg-[#FFF7E6] text-xs font-bold uppercase tracking-wider text-[#2D3A47]">
              <tr>
                <th className="px-4 py-3.5">Vehicle</th>
                <th className="px-4 py-3.5">Document Type</th>
                <th className="px-4 py-3.5">Document Number</th>
                <th className="px-4 py-3.5">Issue Date</th>
                <th className="px-4 py-3.5">Expiry Date</th>
                <th className="px-4 py-3.5">Validity Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2D3A47]/10">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-sm text-[#2D3A47]/70"
                  >
                    No documents match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => {
                  const v = vehicleMap.get(d.vehicleId);
                  const val = getDocumentValidity(d.expiryDate, today);
                  return (
                    <tr
                      key={d.id}
                      className="hover:bg-[#FFF7E6]/45 transition-colors"
                    >
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#2D3A47]">
                          {v?.name || d.vehicleId}
                        </div>
                        <div className="text-xs font-mono text-[#2D3A47]/70">
                          {v?.registrationNumber || ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-[#2D3A47]">
                        {d.documentType}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-[#2D3A47]">
                        {d.documentNumber}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#2D3A47]">
                        {d.issueDate}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-[#2D3A47]">
                        {d.expiryDate}
                      </td>
                      <td className="px-4 py-3.5">
                        <DocumentValidityBadge
                          status={val.status}
                          label={val.warningLabel}
                        />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewing(d)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2D3A47]/15 bg-white px-2.5 py-1 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(d)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2D3A47]/15 bg-white px-2.5 py-1 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Document Modal */}
      <Modal
        isOpen={isFormOpen}
        title={editing ? `Edit Document (${editing.id})` : 'Add Vehicle Document'}
        onClose={() => setIsFormOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#2D3A47]">
              Vehicle *
            </label>
            <select
              value={form.vehicleId}
              onChange={(e) =>
                setForm((p) => ({ ...p, vehicleId: e.target.value }))
              }
              className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.registrationNumber})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[#2D3A47]">
                Document Type *
              </label>
              <select
                value={form.documentType}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    documentType: e.target.value as FleetDocumentType,
                  }))
                }
                className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              >
                {DOC_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2D3A47]">
                Document Number *
              </label>
              <input
                required
                type="text"
                value={form.documentNumber}
                onChange={(e) =>
                  setForm((p) => ({ ...p, documentNumber: e.target.value }))
                }
                className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2D3A47]">
                Issue Date *
              </label>
              <input
                required
                type="date"
                value={form.issueDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, issueDate: e.target.value }))
                }
                className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2D3A47]">
                Expiry Date *
              </label>
              <input
                required
                type="date"
                value={form.expiryDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, expiryDate: e.target.value }))
                }
                className="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#B46A72] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2D3A47]">
              Document Copy (Simulated Upload)
            </label>
            <label className="mt-1 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#2D3A47]/25 bg-[#FFF7E6]/50 px-3 py-2.5 text-xs text-[#2D3A47] hover:border-[#B46A72]">
              <Upload className="h-4 w-4 text-[#B46A72]" />
              <span>
                {form.fileName
                  ? `Selected: ${form.fileName}`
                  : 'Choose PDF or image file...'}
              </span>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setForm((p) => ({ ...p, fileName: file.name }));
                  }
                }}
              />
            </label>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-[#2D3A47] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#B46A72] px-4 py-2 text-sm font-semibold text-white hover:bg-[#9C565E] cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              {editing ? 'Save Changes' : 'Save Document'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Document Modal */}
      <Modal
        isOpen={Boolean(viewing)}
        title={viewing ? `${viewing.documentType} — ${viewing.id}` : ''}
        onClose={() => setViewing(null)}
      >
        {viewing && (
          <div className="space-y-3 text-sm text-[#2D3A47]">
            <div className="rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-4 space-y-2 text-xs">
              <div>
                <strong>Vehicle:</strong>{' '}
                {vehicleMap.get(viewing.vehicleId)?.name || viewing.vehicleId} (
                {vehicleMap.get(viewing.vehicleId)?.registrationNumber})
              </div>
              <div>
                <strong>Document Number:</strong> {viewing.documentNumber}
              </div>
              <div>
                <strong>Issue Date:</strong> {viewing.issueDate} ·{' '}
                <strong>Expiry Date:</strong> {viewing.expiryDate}
              </div>
              <div>
                <strong>Status:</strong>{' '}
                <DocumentValidityBadge
                  status={getDocumentValidity(viewing.expiryDate, today).status}
                  label={
                    getDocumentValidity(viewing.expiryDate, today).warningLabel
                  }
                />
              </div>
              {viewing.fileName && (
                <div>
                  <strong>Attached File (Mock):</strong> {viewing.fileName}
                </div>
              )}
              {viewing.notes && (
                <div>
                  <strong>Notes:</strong> {viewing.notes}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
