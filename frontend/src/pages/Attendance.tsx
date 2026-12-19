import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  CalendarCheck2,
  Clock,
  Info,
  Plus,
  UserCheck,
  UserX,
} from 'lucide-react';
import DataTable from '../components/common/DataTable';
import type { TableColumn } from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import SearchFilterBar from '../components/common/SearchFilterBar';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import type { BadgeTone } from '../components/common/StatusBadge';
import { hasPermission } from '../config/permissions';
import { useAuth } from '../context/AuthContext';
import {
  formatIsoTime,
  getAllCsvInstructors,
  getJoinedInstructorAttendance,
  getJoinedSessionAttendance,
  getUserById,
  readStoredBookingActualTimes,
  readStoredInstructorAttendance,
  saveStoredBookingActualTimes,
  saveStoredInstructorAttendance,
} from '../data/csvQueries';
import type {
  JoinedInstructorAttendance,
  JoinedSessionAttendance,
} from '../data/csvQueries';
import type {
  CsvBookingActualTime,
  CsvInstructorAttendance,
  CsvInstructorAttendanceStatus,
} from '../types/csv';

type AttendanceTab = 'instructor' | 'session';

const EMP_TONE: Record<CsvInstructorAttendanceStatus, BadgeTone> = {
  PRESENT: 'emerald',
  HALF_DAY: 'amber',
  ABSENT: 'rose',
  LEAVE: 'slate',
};

export default function Attendance() {
  const { user } = useAuth();
  const canManage = hasPermission(user?.role, 'attendance:manage');

  const [activeTab, setActiveTab] = useState<AttendanceTab>('instructor');
  const [empRecords, setEmpRecords] = useState<CsvInstructorAttendance[]>(() =>
    readStoredInstructorAttendance()
  );
  const [sessionRecords, setSessionRecords] = useState<CsvBookingActualTime[]>(
    () => readStoredBookingActualTimes()
  );

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [instructorFilter, setInstructorFilter] = useState('all');

  // Add Instructor Attendance Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addError, setAddError] = useState('');
  const instructors = useMemo(() => getAllCsvInstructors(), []);
  const [form, setForm] = useState({
    instructor_id: instructors[0]?.id || '',
    attendance_date: '2026-12-19',
    status: 'PRESENT' as CsvInstructorAttendanceStatus,
    check_in: '08:30:00',
    check_out: '17:00:00',
  });

  const joinedEmp = useMemo(
    () => getJoinedInstructorAttendance(empRecords),
    [empRecords]
  );
  const joinedSessions = useMemo(
    () => getJoinedSessionAttendance(sessionRecords),
    [sessionRecords]
  );

  const filteredEmp = useMemo(() => {
    const q = search.trim().toLowerCase();
    return joinedEmp.filter((item) => {
      const name = item.instructorUser?.name.toLowerCase() || '';
      const matchesSearch =
        !q ||
        name.includes(q) ||
        item.record.attendance_date.includes(q) ||
        item.record.id.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'all' || item.record.status === statusFilter;
      const matchesInstructor =
        instructorFilter === 'all' ||
        item.record.instructor_id === instructorFilter;
      return matchesSearch && matchesStatus && matchesInstructor;
    });
  }, [joinedEmp, search, statusFilter, instructorFilter]);

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return joinedSessions.filter((item) => {
      const learnerName = item.learnerUser?.name.toLowerCase() || '';
      const insName = item.instructorUser?.name.toLowerCase() || '';
      const matchesSearch =
        !q ||
        learnerName.includes(q) ||
        insName.includes(q) ||
        item.date.includes(q) ||
        item.actual.booking_id.toLowerCase().includes(q);
      const matchesInstructor =
        instructorFilter === 'all' ||
        item.booking?.instructor_id === instructorFilter;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'ATTENDED' && item.actual.instructor_attended) ||
        (statusFilter === 'MISSED' && !item.actual.instructor_attended);
      return matchesSearch && matchesInstructor && matchesStatus;
    });
  }, [joinedSessions, search, instructorFilter, statusFilter]);

  const empSummary = useMemo(() => {
    const present = empRecords.filter((r) => r.status === 'PRESENT').length;
    const halfDay = empRecords.filter((r) => r.status === 'HALF_DAY').length;
    const absent = empRecords.filter((r) => r.status === 'ABSENT').length;
    const leave = empRecords.filter((r) => r.status === 'LEAVE').length;
    return { present, halfDay, absent, leave };
  }, [empRecords]);

  const sessionSummary = useMemo(() => {
    const attended = sessionRecords.filter((r) => r.instructor_attended).length;
    const missed = sessionRecords.length - attended;
    return { total: sessionRecords.length, attended, missed };
  }, [sessionRecords]);

  const handleAddEmpAttendance = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const duplicate = empRecords.some(
      (r) =>
        r.instructor_id === form.instructor_id &&
        r.attendance_date === form.attendance_date
    );
    if (duplicate) {
      setAddError(
        'An attendance record already exists for this instructor on the selected date.'
      );
      return;
    }

    const created: CsvInstructorAttendance = {
      id: `ia-${Date.now()}`,
      ...form,
    };
    const next = [created, ...empRecords];
    setEmpRecords(next);
    saveStoredInstructorAttendance(next);
    setAddError('');
    setIsAddOpen(false);
  };

  const toggleSessionAttended = (bookingId: string) => {
    if (!canManage) return;
    const next = sessionRecords.map((r) =>
      r.booking_id === bookingId
        ? { ...r, instructor_attended: !r.instructor_attended }
        : r
    );
    setSessionRecords(next);
    saveStoredBookingActualTimes(next);
  };

  const empColumns: TableColumn<JoinedInstructorAttendance>[] = [
    {
      key: 'instructor',
      header: 'Instructor',
      render: (item) => (
        <div>
          <p className="font-medium text-[#111827]">
            {item.instructorUser?.name || 'Instructor'}
          </p>
          <p className="text-xs text-[#6B7280]">
            {item.instructor?.qualification || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (item) => (
        <span className="font-medium text-[#111827] tabular-nums">
          {item.record.attendance_date}
        </span>
      ),
    },
    {
      key: 'times',
      header: 'Check-In / Check-Out',
      render: (item) => (
        <span className="text-xs text-[#6B7280] tabular-nums">
          {item.record.check_in || '—'} – {item.record.check_out || '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => (
        <StatusBadge
          label={item.record.status}
          tone={EMP_TONE[item.record.status]}
          dot
        />
      ),
    },
  ];

  const sessionColumns: TableColumn<JoinedSessionAttendance>[] = [
    {
      key: 'date',
      header: 'Session Date',
      render: (item) => (
        <div>
          <p className="font-medium text-[#111827] tabular-nums">{item.date}</p>
          <p className="text-xs text-[#6B7280] tabular-nums">
            {formatIsoTime(item.actual.actual_start_at)} –{' '}
            {formatIsoTime(item.actual.actual_end_at)} (
            {item.actual.actual_duration_minutes} mins)
          </p>
        </div>
      ),
    },
    {
      key: 'learner',
      header: 'Learner',
      render: (item) => (
        <span className="font-medium text-[#111827]">
          {item.learnerUser?.name || 'Learner'}
        </span>
      ),
    },
    {
      key: 'instructor',
      header: 'Instructor',
      render: (item) => (
        <span className="text-sm text-[#111827]">
          {item.instructorUser?.name || 'Instructor'}
        </span>
      ),
    },
    {
      key: 'attended',
      header: 'Instructor Attended',
      render: (item) => (
        <StatusBadge
          label={item.actual.instructor_attended ? 'Attended' : 'Not Attended'}
          tone={item.actual.instructor_attended ? 'emerald' : 'rose'}
          dot
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      render: (item) =>
        canManage ? (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => toggleSessionAttended(item.actual.booking_id)}
              className="rounded-lg border border-[#E8E7E4] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F4F2EF] cursor-pointer"
            >
              Toggle Status
            </button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Attendance Management"
        description="Track instructor employment attendance and lesson session attendance from CSV records."
        actions={
          canManage && activeTab === 'instructor' ? (
            <button
              type="button"
              onClick={() => {
                setAddError('');
                setIsAddOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#EA580C] transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Record Instructor Attendance</span>
            </button>
          ) : undefined
        }
      />

      {/* Dataset boundary notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#E8E7E4] bg-white px-4 py-3 text-xs text-[#6B7280]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
        <span>
          Using actual CSV records from{' '}
          <code className="font-mono text-[#111827]">
            instructor_attendance.csv
          </code>{' '}
          and{' '}
          <code className="font-mono text-[#111827]">
            booking_actual_times.csv
          </code>
          . Learner-specific lesson attendance is omitted because no learner
          attendance field exists in the dataset.
        </span>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E8E7E4] pb-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab('instructor');
            setStatusFilter('all');
          }}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
            activeTab === 'instructor'
              ? 'bg-[#111827] text-white'
              : 'bg-white text-[#6B7280] hover:bg-[#E8E7E4]/50'
          }`}
        >
          <UserCheck className="h-4 w-4" />
          <span>Instructor Employment Attendance</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('session');
            setStatusFilter('all');
          }}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
            activeTab === 'session'
              ? 'bg-[#111827] text-white'
              : 'bg-white text-[#6B7280] hover:bg-[#E8E7E4]/50'
          }`}
        >
          <Clock className="h-4 w-4" />
          <span>Lesson Session Attendance</span>
        </button>
      </div>

      {activeTab === 'instructor' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Present"
              value={empSummary.present}
              icon={UserCheck}
              tone="emerald"
            />
            <StatCard
              label="Half Day"
              value={empSummary.halfDay}
              icon={Clock}
              tone="amber"
            />
            <StatCard
              label="Absent"
              value={empSummary.absent}
              icon={UserX}
              tone="rose"
            />
            <StatCard
              label="On Leave"
              value={empSummary.leave}
              icon={CalendarCheck2}
              tone="navy"
            />
          </div>

          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search by instructor name or date..."
            filters={
              <>
                <select
                  value={instructorFilter}
                  onChange={(e) => setInstructorFilter(e.target.value)}
                  className="rounded-lg border border-[#E8E7E4] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#F97316] focus:outline-none"
                >
                  <option value="all">All Instructors</option>
                  {instructors.map((ins) => {
                    const u = getUserById(ins.user_id);
                    return (
                      <option key={ins.id} value={ins.id}>
                        {u?.name || ins.id}
                      </option>
                    );
                  })}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-[#E8E7E4] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#F97316] focus:outline-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="PRESENT">PRESENT</option>
                  <option value="HALF_DAY">HALF_DAY</option>
                  <option value="ABSENT">ABSENT</option>
                  <option value="LEAVE">LEAVE</option>
                </select>
              </>
            }
          />

          <DataTable
            columns={empColumns}
            data={filteredEmp}
            keyExtractor={(item) => item.record.id}
            emptyTitle="No instructor attendance records found"
          />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              label="Recorded Sessions"
              value={sessionSummary.total}
              icon={CalendarCheck2}
              tone="navy"
            />
            <StatCard
              label="Instructor Attended"
              value={sessionSummary.attended}
              icon={UserCheck}
              tone="emerald"
            />
            <StatCard
              label="Instructor Missed"
              value={sessionSummary.missed}
              icon={UserX}
              tone="rose"
            />
          </div>

          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search by learner, instructor, or booking ID..."
            filters={
              <>
                <select
                  value={instructorFilter}
                  onChange={(e) => setInstructorFilter(e.target.value)}
                  className="rounded-lg border border-[#E8E7E4] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#F97316] focus:outline-none"
                >
                  <option value="all">All Instructors</option>
                  {instructors.map((ins) => {
                    const u = getUserById(ins.user_id);
                    return (
                      <option key={ins.id} value={ins.id}>
                        {u?.name || ins.id}
                      </option>
                    );
                  })}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-[#E8E7E4] bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#F97316] focus:outline-none"
                >
                  <option value="all">All Session Statuses</option>
                  <option value="ATTENDED">Attended</option>
                  <option value="MISSED">Not Attended</option>
                </select>
              </>
            }
          />

          <DataTable
            columns={sessionColumns}
            data={filteredSessions}
            keyExtractor={(item) => item.actual.booking_id}
            emptyTitle="No session attendance records found"
          />
        </div>
      )}

      <Modal
        isOpen={isAddOpen}
        title="Record Instructor Attendance"
        onClose={() => setIsAddOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddEmpAttendance} className="space-y-4">
          {addError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{addError}</span>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#111827]">
              Instructor
            </label>
            <select
              value={form.instructor_id}
              onChange={(e) => {
                setAddError('');
                setForm((prev) => ({ ...prev, instructor_id: e.target.value }));
              }}
              className="mt-1.5 block w-full rounded-lg border border-[#E8E7E4] bg-white px-3 py-2 text-sm focus:border-[#F97316] focus:outline-none"
            >
              {instructors.map((ins) => {
                const u = getUserById(ins.user_id);
                return (
                  <option key={ins.id} value={ins.id}>
                    {u?.name || ins.id}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#111827]">
                Date
              </label>
              <input
                required
                type="date"
                value={form.attendance_date}
                onChange={(e) => {
                  setAddError('');
                  setForm((prev) => ({
                    ...prev,
                    attendance_date: e.target.value,
                  }));
                }}
                className="mt-1.5 block w-full rounded-lg border border-[#E8E7E4] px-3 py-2 text-sm focus:border-[#F97316] focus:outline-none"
              />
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
                    status: e.target.value as CsvInstructorAttendanceStatus,
                  }))
                }
                className="mt-1.5 block w-full rounded-lg border border-[#E8E7E4] bg-white px-3 py-2 text-sm focus:border-[#F97316] focus:outline-none"
              >
                <option value="PRESENT">PRESENT</option>
                <option value="HALF_DAY">HALF_DAY</option>
                <option value="ABSENT">ABSENT</option>
                <option value="LEAVE">LEAVE</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#111827]">
                Check-In
              </label>
              <input
                type="text"
                value={form.check_in}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, check_in: e.target.value }))
                }
                className="mt-1.5 block w-full rounded-lg border border-[#E8E7E4] px-3 py-2 text-sm focus:border-[#F97316] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#111827]">
                Check-Out
              </label>
              <input
                type="text"
                value={form.check_out}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, check_out: e.target.value }))
                }
                className="mt-1.5 block w-full rounded-lg border border-[#E8E7E4] px-3 py-2 text-sm focus:border-[#F97316] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[#E8E7E4] pt-4">
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              className="rounded-lg border border-[#E8E7E4] px-4 py-2 text-sm font-medium text-[#6B7280] hover:bg-[#F4F2EF] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#F97316] px-4 py-2 text-sm font-medium text-white hover:bg-[#EA580C] cursor-pointer"
            >
              Save Record
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
