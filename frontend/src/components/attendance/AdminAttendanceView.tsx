import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  FileSpreadsheet,
  Lock,
  Pencil,
  Save,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import Modal from '../common/Modal';
import PageHeader from '../common/PageHeader';
import ThemedCalendarPicker from './ThemedCalendarPicker';
import { useAuth } from '../../context/AuthContext';
import {
  getEmployeeDirectory,
  getTodayIsoDate,
  loadEmployeeAttendance,
  saveEmployeeAttendance,
} from '../../data/attendanceStore';
import type {
  EmployeeAttendanceRecord,
  EmployeeType,
} from '../../types/attendance';

export default function AdminAttendanceView() {
  const { user } = useAuth();
  const directory = useMemo(() => getEmployeeDirectory(), []);
  const today = getTodayIsoDate();

  const [selectedDate, setSelectedDate] = useState<string>(today);
  const isPastDate = selectedDate < today;

  const [records, setRecords] = useState<EmployeeAttendanceRecord[]>(() =>
    loadEmployeeAttendance()
  );
  const [activeGroup, setActiveGroup] = useState<EmployeeType>('Instructor');
  const [searchQuery, setSearchQuery] = useState('');
  const [reportOpen, setReportOpen] = useState(false);

  // Draft map for current selectedDate so Admin clicks Save to commit
  const [draftStatuses, setDraftStatuses] = useState<
    Record<string, 'PRESENT' | 'ABSENT' | undefined>
  >({});
  const [isEditingPast, setIsEditingPast] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const nextDraft: Record<string, 'PRESENT' | 'ABSENT' | undefined> = {};
    for (const r of records) {
      if (r.attendanceDate === selectedDate) {
        if (r.status === 'PRESENT' || r.status === 'ABSENT') {
          nextDraft[r.employeeId] = r.status;
        }
      }
    }
    setDraftStatuses(nextDraft);
    setIsEditingPast(false);
    setSaveNotice(null);
  }, [selectedDate, records]);

  const instructorsList = useMemo(
    () => directory.filter((e) => e.type === 'Instructor'),
    [directory]
  );
  const staffList = useMemo(
    () => directory.filter((e) => e.type === 'Staff'),
    [directory]
  );

  const instructorStats = useMemo(() => {
    let present = 0;
    let absent = 0;
    for (const emp of instructorsList) {
      const st = draftStatuses[emp.id];
      if (st === 'PRESENT') present += 1;
      else if (st === 'ABSENT') absent += 1;
    }
    return { total: instructorsList.length, present, absent };
  }, [instructorsList, draftStatuses]);

  const staffStats = useMemo(() => {
    let present = 0;
    let absent = 0;
    for (const emp of staffList) {
      const st = draftStatuses[emp.id];
      if (st === 'PRESENT') present += 1;
      else if (st === 'ABSENT') absent += 1;
    }
    return { total: staffList.length, present, absent };
  }, [staffList, draftStatuses]);

  const filteredEmployees = useMemo(() => {
    const list = activeGroup === 'Instructor' ? instructorsList : staffList;
    const q = searchQuery.trim().toLowerCase();

    return list.filter((emp) => {
      if (!q) return true;
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.code.toLowerCase().includes(q) ||
        emp.id.toLowerCase().includes(q)
      );
    });
  }, [activeGroup, instructorsList, staffList, searchQuery]);

  const isLocked = isPastDate && !isEditingPast;
  const activeList = activeGroup === 'Instructor' ? instructorsList : staffList;
  const allActiveGroupMarked =
    activeList.length > 0 &&
    activeList.every(
      (emp) =>
        draftStatuses[emp.id] === 'PRESENT' ||
        draftStatuses[emp.id] === 'ABSENT'
    );
  const saveDisabled = isLocked || !allActiveGroupMarked;

  const handleToggleCheckbox = (
    employeeId: string,
    targetStatus: 'PRESENT' | 'ABSENT'
  ) => {
    if (isLocked) return;
    setDraftStatuses((prev) => ({
      ...prev,
      [employeeId]: prev[employeeId] === targetStatus ? undefined : targetStatus,
    }));
    setSaveNotice(null);
  };

  const handleSaveAttendance = () => {
    if (isLocked) return;

    const nowIso = new Date().toISOString();
    const updatedBy = user?.name || 'Admin';

    // Keep records for other dates untouched; replace records for selectedDate
    const otherDates = records.filter(
      (r) => r.attendanceDate !== selectedDate
    );

    const newForDate: EmployeeAttendanceRecord[] = [];
    for (const emp of directory) {
      const status = draftStatuses[emp.id];
      if (!status) continue;
      const existing = records.find(
        (r) => r.employeeId === emp.id && r.attendanceDate === selectedDate
      );
      newForDate.push({
        id:
          existing?.id ||
          `EMP-ATT-${Date.now()}-${emp.id.slice(0, 6)}`,
        employeeId: emp.id,
        employeeName: emp.name,
        employeeType: emp.type,
        attendanceDate: selectedDate,
        status,
        checkIn: status === 'PRESENT' ? existing?.checkIn || '09:00' : '',
        checkOut: status === 'PRESENT' ? existing?.checkOut || '17:00' : '',
        remarks: existing?.remarks || '',
        auditTrail: [
          ...(existing?.auditTrail || []),
          {
            updatedAt: nowIso,
            updatedBy,
            summary: `Saved ${status}`,
          },
        ],
      });
    }

    const next = [...newForDate, ...otherDates];
    saveEmployeeAttendance(next);
    setRecords(next);
    setIsEditingPast(false);
    setSaveNotice(
      isPastDate ? 'Past attendance updated' : 'Attendance saved'
    );
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setSaveNotice(null);
    }, 5000);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Attendance Management"
        description="Mark daily attendance separately for instructors and staff."
        actions={
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#2D3A47]/20 bg-white px-4 py-2 text-sm font-semibold text-[#2D3A47] hover:bg-[#FFF7E6] transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#B46A72]" />
            Attendance Report
          </button>
        }
      />

      {/* Search Bar + Calendar Date Selection (with Holidays) */}
      <div className="rounded-2xl border border-[#2D3A47]/12 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2D3A47]/55" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${activeGroup.toLowerCase()} by name or ID...`}
              className="w-full rounded-xl border border-[#2D3A47]/15 bg-[#FFF7E6]/50 py-2.5 pl-10 pr-4 text-sm text-[#2D3A47] placeholder-[#2D3A47]/55 focus:border-[#B46A72] focus:bg-white focus:outline-none"
            />
          </div>

          <ThemedCalendarPicker
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
          />
        </div>
      </div>

      {/* Two Boxes Below Search Field: Instructor & Staff */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setActiveGroup('Instructor')}
          className={`flex items-center justify-between rounded-2xl border p-4 text-left transition-all ${
            activeGroup === 'Instructor'
              ? 'border-[#2D3A47] bg-[#2D3A47] text-[#FFF7E6] shadow-md'
              : 'border-[#2D3A47]/12 bg-white text-[#2D3A47] hover:border-[#B46A72]/50'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                activeGroup === 'Instructor'
                  ? 'bg-[#FFF7E6]/15 text-[#F7C8D3]'
                  : 'bg-[#FFF7E6] text-[#2D3A47]'
              }`}
            >
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold">Instructor Attendance</div>
              <div
                className={`text-xs ${
                  activeGroup === 'Instructor'
                    ? 'text-[#FFF7E6]/80'
                    : 'text-[#2D3A47]/70'
                }`}
              >
                {instructorStats.total} instructors
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-emerald-700">
              P: {instructorStats.present}
            </span>
            <span className="rounded-lg bg-rose-100 px-2.5 py-1 text-rose-700">
              A: {instructorStats.absent}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveGroup('Staff')}
          className={`flex items-center justify-between rounded-2xl border p-4 text-left transition-all ${
            activeGroup === 'Staff'
              ? 'border-[#2D3A47] bg-[#2D3A47] text-[#FFF7E6] shadow-md'
              : 'border-[#2D3A47]/12 bg-white text-[#2D3A47] hover:border-[#B46A72]/50'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                activeGroup === 'Staff'
                  ? 'bg-[#FFF7E6]/15 text-[#F7C8D3]'
                  : 'bg-[#FFF7E6] text-[#2D3A47]'
              }`}
            >
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold">Staff Attendance</div>
              <div
                className={`text-xs ${
                  activeGroup === 'Staff'
                    ? 'text-[#FFF7E6]/80'
                    : 'text-[#2D3A47]/70'
                }`}
              >
                {staffStats.total} office &amp; admin staff members
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-emerald-700">
              P: {staffStats.present}
            </span>
            <span className="rounded-lg bg-rose-100 px-2.5 py-1 text-rose-700">
              A: {staffStats.absent}
            </span>
          </div>
        </button>
      </div>

      {/* Past Date Lock Banner with Admin Override Button */}
      {isPastDate && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B46A72]/25 bg-[#F7C8D3]/35 px-4 py-3 text-xs font-semibold text-[#2D3A47]">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#B46A72]" />
            <span>
              {isEditingPast
                ? 'Editing past attendance — make changes below and click Save.'
                : 'Previous date selected — saved attendance is locked.'}
            </span>
          </div>
          {!isEditingPast && (
            <button
              type="button"
              onClick={() => {
                setIsEditingPast(true);
                setSaveNotice(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2D3A47]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#2D3A47] hover:border-[#B46A72]"
            >
              <Pencil className="h-3.5 w-3.5 text-[#B46A72]" />
              Update Past Attendance
            </button>
          )}
        </div>
      )}

      {/* Simplified Attendance Table + Save Footer */}
      <div className="overflow-hidden rounded-2xl border border-[#2D3A47]/12 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FFF7E6] text-xs font-bold uppercase tracking-wider text-[#2D3A47]">
              <tr>
                <th className="px-5 py-3.5">
                  {activeGroup === 'Instructor' ? 'instructor_id' : 'staff_id'}
                </th>
                <th className="px-5 py-3.5">
                  {activeGroup === 'Instructor'
                    ? 'Instructor Name & Courses'
                    : 'Staff Name'}
                </th>
                <th className="px-5 py-3.5 text-center">Present</th>
                <th className="px-5 py-3.5 text-center">Absent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2D3A47]/10">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-10 text-center text-sm text-[#2D3A47]/70"
                  >
                    No {activeGroup.toLowerCase()} records match your search.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => {
                  const status = draftStatuses[emp.id];
                  const isPresent = status === 'PRESENT';
                  const isAbsent = status === 'ABSENT';

                  return (
                    <tr
                      key={emp.id}
                      className="hover:bg-[#FFF7E6]/45 transition-colors"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#2D3A47]">
                        <div>{emp.code}</div>
                        <div className="text-[11px] font-normal text-[#2D3A47]/60 truncate max-w-[140px]">
                          {emp.id}
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-[#2D3A47]">
                          {emp.name}
                        </div>
                        {activeGroup === 'Instructor' && emp.courses.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {emp.courses.map((courseName) => (
                              <span
                                key={courseName}
                                className="inline-flex items-center rounded-md bg-[#FFF7E6] border border-[#2D3A47]/12 px-2 py-0.5 text-[11px] font-medium text-[#2D3A47]"
                              >
                                {courseName}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      {/* Green Present Checkbox */}
                      <td className="px-5 py-3.5 text-center">
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() =>
                            handleToggleCheckbox(emp.id, 'PRESENT')
                          }
                          aria-label={`Mark ${emp.name} present`}
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border-2 transition-all ${
                            isPresent
                              ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                              : 'border-emerald-500/50 bg-emerald-50 text-emerald-600 hover:border-emerald-600 hover:bg-emerald-100'
                          } ${isLocked ? 'opacity-60 cursor-not-allowed' : ''}`}
                        >
                          <Check className="h-4 w-4 stroke-[2.75]" />
                        </button>
                      </td>

                      {/* Red Absent Checkbox */}
                      <td className="px-5 py-3.5 text-center">
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => handleToggleCheckbox(emp.id, 'ABSENT')}
                          aria-label={`Mark ${emp.name} absent`}
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border-2 transition-all ${
                            isAbsent
                              ? 'border-rose-600 bg-rose-600 text-white shadow-xs'
                              : 'border-rose-400/60 bg-rose-50 text-rose-600 hover:border-rose-600 hover:bg-rose-100'
                          } ${isLocked ? 'opacity-60 cursor-not-allowed' : ''}`}
                        >
                          <X className="h-4 w-4 stroke-[2.75]" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Save Bar */}
        <div className="flex items-center justify-between border-t border-[#2D3A47]/12 bg-[#FFF7E6]/50 px-5 py-3.5">
          <div className="text-xs font-semibold">
            {saveNotice ? (
              <span className="text-emerald-700">✓ {saveNotice}</span>
            ) : !isLocked && !allActiveGroupMarked ? (
              <span className="text-[#2D3A47]/70">
                Mark attendance for all {activeGroup.toLowerCase()}s to enable Save
              </span>
            ) : null}
          </div>
          <button
            type="button"
            disabled={saveDisabled}
            onClick={handleSaveAttendance}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold transition-colors shadow-xs ${
              saveDisabled
                ? 'bg-[#F7C8D3] text-[#2D3A47]/65 cursor-not-allowed'
                : 'bg-[#B46A72] hover:bg-[#9C565E] text-white'
            }`}
          >
            <Save className="h-4 w-4" />
            Save
          </button>
        </div>
      </div>

      {/* Attendance Report Modal */}
      <Modal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        title={`Attendance Summary — ${selectedDate}`}
      >
        <div className="space-y-4 text-sm text-[#2D3A47]">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-3.5">
              <div className="text-xs font-bold uppercase text-[#2D3A47]/70">
                Instructors
              </div>
              <div className="mt-1 text-lg font-bold">
                {instructorStats.present} Present · {instructorStats.absent}{' '}
                Absent
              </div>
              <div className="text-xs text-[#2D3A47]/70">
                Out of {instructorStats.total} total instructors
              </div>
            </div>

            <div className="rounded-xl border border-[#2D3A47]/12 bg-[#FFF7E6]/60 p-3.5">
              <div className="text-xs font-bold uppercase text-[#2D3A47]/70">
                Staff
              </div>
              <div className="mt-1 text-lg font-bold">
                {staffStats.present} Present · {staffStats.absent} Absent
              </div>
              <div className="text-xs text-[#2D3A47]/70">
                Out of {staffStats.total} total staff
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="rounded-xl bg-[#2D3A47] px-4 py-2 text-sm font-semibold text-[#FFF7E6]"
            >
              Close
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
