import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Calendar, Eye, Mail, Pencil, Phone, Plus } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import type { TableColumn } from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatusBadge from '../components/common/StatusBadge';
import type { BadgeTone } from '../components/common/StatusBadge';
import { MOCK_INSTRUCTORS } from '../data/mockAdminData';
import type { InstructorRecord, InstructorStatus } from '../types/admin';

const STATUS_TONE: Record<InstructorStatus, BadgeTone> = {
  Active: 'emerald',
  'On Leave': 'amber',
  Inactive: 'slate',
};

interface InstructorFormState {
  name: string;
  email: string;
  phone: string;
  transmission: InstructorRecord['transmission'];
  status: InstructorStatus;
  workingHours: string;
}

const DEFAULT_FORM: InstructorFormState = {
  name: '',
  email: '',
  phone: '',
  transmission: 'Both',
  status: 'Active',
  workingHours: '09:00 AM – 05:00 PM',
};

export default function Instructors() {
  const [instructors, setInstructors] =
    useState<InstructorRecord[]>(MOCK_INSTRUCTORS);
  const [search, setSearch] = useState('');
  const [transmissionFilter, setTransmissionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<InstructorRecord | null>(null);
  const [form, setForm] = useState<InstructorFormState>(DEFAULT_FORM);
  const [viewing, setViewing] = useState<InstructorRecord | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return instructors.filter((item) => {
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q);
      const matchesTransmission =
        transmissionFilter === 'all' ||
        item.transmission === transmissionFilter;
      const matchesStatus =
        statusFilter === 'all' || item.status === statusFilter;
      return matchesSearch && matchesTransmission && matchesStatus;
    });
  }, [instructors, search, transmissionFilter, statusFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm(DEFAULT_FORM);
    setIsFormOpen(true);
  };

  const openEdit = (item: InstructorRecord) => {
    setEditing(item);
    setForm({
      name: item.name,
      email: item.email,
      phone: item.phone,
      transmission: item.transmission,
      status: item.status,
      workingHours: item.workingHours,
    });
    setIsFormOpen(true);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;

    if (editing) {
      setInstructors((prev) =>
        prev.map((item) =>
          item.id === editing.id
            ? {
                ...item,
                ...form,
                name: form.name.trim(),
                email: form.email.trim(),
              }
            : item
        )
      );
    } else {
      const created: InstructorRecord = {
        id: `INS-${200 + instructors.length + 1}`,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || '+1 (555) 310-0000',
        transmission: form.transmission,
        status: form.status,
        availabilityDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        workingHours: form.workingHours,
        assignedLearners: [],
        attendanceRate: '100%',
        lessonsThisMonth: 0,
        lessonHistory: [],
      };
      setInstructors((prev) => [created, ...prev]);
    }
    setIsFormOpen(false);
  };

  const columns: TableColumn<InstructorRecord>[] = [
    {
      key: 'instructor',
      header: 'Instructor',
      render: (item) => (
        <div>
          <p className="font-medium text-[#111827]">
            {item.name}{' '}
            <span className="ml-1 text-xs font-normal text-slate-400">
              {item.id}
            </span>
          </p>
          <p className="text-xs text-slate-500">{item.email}</p>
        </div>
      ),
    },
    {
      key: 'transmission',
      header: 'Transmission',
      render: (item) => (
        <span className="text-xs font-medium text-slate-700">
          {item.transmission}
        </span>
      ),
    },
    {
      key: 'schedule',
      header: 'Availability',
      headerClassName: 'hidden md:table-cell',
      cellClassName: 'hidden md:table-cell',
      render: (item) => (
        <div>
          <p className="text-xs font-medium text-[#111827]">
            {item.availabilityDays.join(', ')}
          </p>
          <p className="text-[11px] text-slate-400">{item.workingHours}</p>
        </div>
      ),
    },
    {
      key: 'attendance',
      header: 'Attendance',
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden sm:table-cell',
      render: (item) => (
        <span className="text-xs font-medium text-[#111827]">
          {item.attendanceRate} ({item.lessonsThisMonth} lessons)
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => (
        <StatusBadge
          label={item.status}
          tone={STATUS_TONE[item.status]}
          dot
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      render: (item) => (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setViewing(item)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Profile</span>
          </button>
          <button
            type="button"
            onClick={() => openEdit(item)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit</span>
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Instructors"
        description="Manage driving instructors, schedules, assigned learners, and attendance."
        actions={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#EA580C] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Instructor</span>
          </button>
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search instructors by name, email, or ID..."
        filters={
          <>
            <select
              value={transmissionFilter}
              onChange={(e) => setTransmissionFilter(e.target.value)}
              aria-label="Filter by transmission"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#F97316] focus:outline-none"
            >
              <option value="all">All Transmissions</option>
              <option value="Manual">Manual</option>
              <option value="Automatic">Automatic</option>
              <option value="Both">Both</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#F97316] focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
              <option value="Inactive">Inactive</option>
            </select>
          </>
        }
      />

      <DataTable
        columns={columns}
        data={filtered}
        keyExtractor={(item) => item.id}
        emptyTitle="No instructors found"
      />

      {/* Add / Edit Modal */}
      <Modal
        isOpen={isFormOpen}
        title={editing ? `Edit ${editing.name}` : 'Add Instructor'}
        onClose={() => setIsFormOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#111827]">
                Full Name
              </label>
              <input
                required
                type="text"
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#F97316] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#111827]">
                Email
              </label>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, email: e.target.value }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#F97316] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#111827]">
                Phone
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, phone: e.target.value }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#F97316] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#111827]">
                Working Hours
              </label>
              <input
                type="text"
                value={form.workingHours}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, workingHours: e.target.value }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#F97316] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#111827]">
                Transmission
              </label>
              <select
                value={form.transmission}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    transmission: e.target
                      .value as InstructorRecord['transmission'],
                  }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#F97316] focus:outline-none"
              >
                <option value="Both">Both</option>
                <option value="Manual">Manual</option>
                <option value="Automatic">Automatic</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#111827]">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    status: e.target.value as InstructorStatus,
                  }))
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#F97316] focus:outline-none"
              >
                <option value="Active">Active</option>
                <option value="On Leave">On Leave</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#F97316] px-4 py-2 text-sm font-medium text-white hover:bg-[#EA580C] cursor-pointer"
            >
              {editing ? 'Save Changes' : 'Add Instructor'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Instructor Profile Modal */}
      <Modal
        isOpen={Boolean(viewing)}
        title={viewing?.name || 'Instructor Profile'}
        subtitle={viewing ? `${viewing.id} · ${viewing.transmission}` : undefined}
        onClose={() => setViewing(null)}
        maxWidthClass="max-w-2xl"
      >
        {viewing && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 rounded-xl bg-[#F4F2EF] p-4 sm:grid-cols-2">
              <div className="flex items-center gap-2 text-sm text-[#111827]">
                <Mail className="h-4 w-4 text-slate-400" />
                <span>{viewing.email}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-[#111827]">
                <Phone className="h-4 w-4 text-slate-400" />
                <span>{viewing.phone}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-[#111827]">
                <Calendar className="h-4 w-4 text-slate-400" />
                <span>
                  {viewing.availabilityDays.join(', ')} · {viewing.workingHours}
                </span>
              </div>
              <div className="text-sm text-[#111827]">
                Attendance:{' '}
                <span className="font-semibold text-[#F97316]">
                  {viewing.attendanceRate}
                </span>{' '}
                ({viewing.lessonsThisMonth} lessons this month)
              </div>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-[#111827]">
                Assigned Learners ({viewing.assignedLearners.length})
              </h4>
              <div className="mt-2 flex flex-wrap gap-2">
                {viewing.assignedLearners.length === 0 ? (
                  <p className="text-xs text-slate-500">No assigned learners.</p>
                ) : (
                  viewing.assignedLearners.map((name) => (
                    <StatusBadge key={name} label={name} tone="teal" />
                  ))
                )}
              </div>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-[#111827]">
                Recent Lesson History
              </h4>
              <div className="mt-2 space-y-2">
                {viewing.lessonHistory.length === 0 ? (
                  <p className="text-xs text-slate-500">No lesson history yet.</p>
                ) : (
                  viewing.lessonHistory.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-[#111827]">
                          {item.learnerName} — {item.topic}
                        </p>
                        <p className="text-xs text-slate-500">{item.date}</p>
                      </div>
                      <StatusBadge label={item.status} tone="emerald" />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
