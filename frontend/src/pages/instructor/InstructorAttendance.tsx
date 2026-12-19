import { useMemo, useState } from 'react';
import { CalendarCheck2, Clock, UserCheck, UserX } from 'lucide-react';
import DataTable from '../../components/common/DataTable';
import type { TableColumn } from '../../components/common/DataTable';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import type { BadgeTone } from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import {
  formatIsoTime,
  getBookingsForInstructor,
  getInstructorByUserId,
  getJoinedSessionAttendance,
  readStoredBookingActualTimes,
  readStoredInstructorAttendance,
  saveStoredBookingActualTimes,
} from '../../data/csvQueries';
import type { JoinedSessionAttendance } from '../../data/csvQueries';
import type {
  CsvBookingActualTime,
  CsvInstructorAttendance,
  CsvInstructorAttendanceStatus,
} from '../../types/csv';

const EMP_TONE: Record<CsvInstructorAttendanceStatus, BadgeTone> = {
  PRESENT: 'emerald',
  HALF_DAY: 'amber',
  ABSENT: 'rose',
  LEAVE: 'slate',
};

export default function InstructorAttendance() {
  const { user } = useAuth();
  const instructor = user ? getInstructorByUserId(user.id) : null;

  const [tab, setTab] = useState<'employment' | 'sessions'>('employment');
  const [empRecords] = useState<CsvInstructorAttendance[]>(() =>
    readStoredInstructorAttendance()
  );
  const [sessionRecords, setSessionRecords] = useState<CsvBookingActualTime[]>(
    () => readStoredBookingActualTimes()
  );

  const myEmpRecords = useMemo(() => {
    if (!instructor) return [];
    return empRecords
      .filter((r) => r.instructor_id === instructor.id)
      .sort((a, b) => b.attendance_date.localeCompare(a.attendance_date));
  }, [empRecords, instructor]);

  const myBookingIds = useMemo(() => {
    if (!instructor) return new Set<string>();
    return new Set(
      getBookingsForInstructor(instructor.id).map((b) => b.booking.id)
    );
  }, [instructor]);

  const mySessions = useMemo(
    () =>
      getJoinedSessionAttendance(
        sessionRecords.filter((s) => myBookingIds.has(s.booking_id))
      ),
    [sessionRecords, myBookingIds]
  );

  if (!instructor) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-[#E8E7E4] bg-white p-6">
        <EmptyState title="Instructor profile not found" />
      </div>
    );
  }

  const toggleMySession = (bookingId: string) => {
    const next = sessionRecords.map((r) =>
      r.booking_id === bookingId
        ? { ...r, instructor_attended: !r.instructor_attended }
        : r
    );
    setSessionRecords(next);
    saveStoredBookingActualTimes(next);
  };

  const presentCount = myEmpRecords.filter((r) => r.status === 'PRESENT').length;
  const halfDayCount = myEmpRecords.filter((r) => r.status === 'HALF_DAY').length;
  const absentOrLeave = myEmpRecords.filter(
    (r) => r.status === 'ABSENT' || r.status === 'LEAVE'
  ).length;

  const empColumns: TableColumn<CsvInstructorAttendance>[] = [
    {
      key: 'date',
      header: 'Date',
      render: (r) => (
        <span className="font-medium text-[#111827] tabular-nums">
          {r.attendance_date}
        </span>
      ),
    },
    {
      key: 'check_in',
      header: 'Check-In',
      render: (r) => (
        <span className="text-xs text-[#6B7280] tabular-nums">
          {r.check_in || '—'}
        </span>
      ),
    },
    {
      key: 'check_out',
      header: 'Check-Out',
      render: (r) => (
        <span className="text-xs text-[#6B7280] tabular-nums">
          {r.check_out || '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <StatusBadge label={r.status} tone={EMP_TONE[r.status]} dot />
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
      key: 'attended',
      header: 'Attended',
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
      render: (item) => (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => toggleMySession(item.actual.booking_id)}
            className="rounded-lg border border-[#E8E7E4] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F4F2EF] cursor-pointer"
          >
            Toggle Attendance
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="My Attendance"
        description="View your employment attendance and manage attendance for your assigned lesson sessions."
      />

      <div className="flex flex-wrap gap-2 border-b border-[#E8E7E4] pb-3">
        <button
          type="button"
          onClick={() => setTab('employment')}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium cursor-pointer ${
            tab === 'employment'
              ? 'bg-[#111827] text-white'
              : 'bg-white text-[#6B7280] hover:bg-[#E8E7E4]/50'
          }`}
        >
          <UserCheck className="h-4 w-4" />
          <span>My Employment Attendance</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('sessions')}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium cursor-pointer ${
            tab === 'sessions'
              ? 'bg-[#111827] text-white'
              : 'bg-white text-[#6B7280] hover:bg-[#E8E7E4]/50'
          }`}
        >
          <Clock className="h-4 w-4" />
          <span>Assigned Lesson Sessions</span>
        </button>
      </div>

      {tab === 'employment' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              label="Present Days"
              value={presentCount}
              icon={UserCheck}
              tone="emerald"
            />
            <StatCard
              label="Half Days"
              value={halfDayCount}
              icon={Clock}
              tone="amber"
            />
            <StatCard
              label="Absent / Leave"
              value={absentOrLeave}
              icon={UserX}
              tone="navy"
            />
          </div>
          <DataTable
            columns={empColumns}
            data={myEmpRecords}
            keyExtractor={(r) => r.id}
            emptyTitle="No employment attendance records"
          />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard
              label="Total Recorded Sessions"
              value={mySessions.length}
              icon={CalendarCheck2}
              tone="navy"
            />
            <StatCard
              label="Sessions Attended"
              value={mySessions.filter((s) => s.actual.instructor_attended).length}
              icon={UserCheck}
              tone="emerald"
            />
          </div>
          <DataTable
            columns={sessionColumns}
            data={mySessions}
            keyExtractor={(s) => s.actual.booking_id}
            emptyTitle="No lesson session attendance records"
          />
        </div>
      )}
    </div>
  );
}
