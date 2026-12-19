import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import {
  getTodayIsoDate,
  shiftIsoDate,
} from '../../data/attendanceStore';
import {
  fetchCalendarificHolidays,
  getCachedOrFallbackHolidays,
} from '../../data/holidayService';
import type { HolidayEntry } from '../../types/attendance';

interface ThemedCalendarPickerProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  compact?: boolean;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatReadableDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function ThemedCalendarPicker({
  selectedDate,
  onChangeDate,
  compact = false,
}: ThemedCalendarPickerProps) {
  const today = getTodayIsoDate();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedYear = Number(selectedDate.slice(0, 4)) || new Date().getFullYear();
  const selectedMonth = (Number(selectedDate.slice(5, 7)) || 1) - 1;

  const [viewYear, setViewYear] = useState(selectedYear);
  const [viewMonth, setViewMonth] = useState(selectedMonth);
  const [holidays, setHolidays] = useState<HolidayEntry[]>(() =>
    getCachedOrFallbackHolidays(selectedYear)
  );
  const [holidaySource, setHolidaySource] = useState<'calendarific' | 'fallback'>(
    'fallback'
  );

  useEffect(() => {
    setViewYear(selectedYear);
    setViewMonth(selectedMonth);
  }, [selectedYear, selectedMonth]);

  useEffect(() => {
    let active = true;
    fetchCalendarificHolidays(viewYear).then(({ holidays: list, source }) => {
      if (!active) return;
      setHolidays(list);
      setHolidaySource(source);
    });
    return () => {
      active = false;
    };
  }, [viewYear]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const holidayMap = useMemo(() => {
    const map = new Map<string, HolidayEntry>();
    for (const h of holidays) {
      map.set(h.date, h);
    }
    return map;
  }, [holidays]);

  const selectedHoliday = holidayMap.get(selectedDate);

  const monthHolidays = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
    return holidays.filter((h) => h.date.startsWith(prefix));
  }, [holidays, viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstDay; i += 1) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(
        2,
        '0'
      )}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div ref={containerRef} className="relative flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center gap-1 rounded-xl border border-[#2D3A47]/15 bg-[#FFF7E6]/70 p-1">
        <button
          type="button"
          onClick={() => onChangeDate(shiftIsoDate(selectedDate, -1))}
          className="rounded-lg p-1.5 text-[#2D3A47] hover:bg-white transition-colors"
          aria-label="Previous day"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-[#2D3A47] border border-[#2D3A47]/10 shadow-xs hover:border-[#B46A72]/50 transition-colors"
        >
          <CalendarIcon className="h-4 w-4 text-[#B46A72]" />
          <span>{formatReadableDate(selectedDate)}</span>
          {selectedHoliday && (
            <span className="h-2 w-2 rounded-full bg-[#B46A72]" title={selectedHoliday.name} />
          )}
        </button>

        <button
          type="button"
          onClick={() => onChangeDate(shiftIsoDate(selectedDate, 1))}
          className="rounded-lg p-1.5 text-[#2D3A47] hover:bg-white transition-colors"
          aria-label="Next day"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        {!compact && (
          <button
            type="button"
            onClick={() => onChangeDate(today)}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              selectedDate === today
                ? 'bg-[#2D3A47] text-[#FFF7E6]'
                : 'bg-white text-[#2D3A47] hover:bg-[#F7C8D3]/30'
            }`}
          >
            Today
          </button>
        )}
      </div>

      {selectedHoliday && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7C8D3]/50 border border-[#B46A72]/30 px-3 py-1 text-xs font-semibold text-[#2D3A47]">
          <Sparkles className="h-3.5 w-3.5 text-[#B46A72]" />
          Holiday: {selectedHoliday.name}
        </span>
      )}

      {open && (
        <div className="absolute right-0 top-full z-40 mt-2 w-80 rounded-2xl border border-[#2D3A47]/15 bg-white p-4 shadow-xl">
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="rounded-lg p-1.5 text-[#2D3A47] hover:bg-[#FFF7E6]"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="text-sm font-bold text-[#2D3A47]">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </div>
            <button
              type="button"
              onClick={handleNextMonth}
              className="rounded-lg p-1.5 text-[#2D3A47] hover:bg-[#FFF7E6]"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#2D3A47]/70 mb-1">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell.day || !cell.iso) {
                return <div key={`empty-${idx}`} className="h-9" />;
              }
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === today;
              const holiday = holidayMap.get(cell.iso);

              return (
                <button
                  key={cell.iso}
                  type="button"
                  title={holiday ? `${holiday.name} (${holiday.type})` : cell.iso}
                  onClick={() => {
                    onChangeDate(cell.iso!);
                    setOpen(false);
                  }}
                  className={`relative flex h-9 flex-col items-center justify-center rounded-lg text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'bg-[#2D3A47] text-[#FFF7E6]'
                      : holiday
                      ? 'bg-[#F7C8D3]/50 text-[#2D3A47] hover:bg-[#F7C8D3]'
                      : isToday
                      ? 'ring-1 ring-[#B46A72] bg-[#FFF7E6] text-[#2D3A47]'
                      : 'text-[#2D3A47] hover:bg-[#FFF7E6]'
                  }`}
                >
                  <span>{cell.day}</span>
                  {holiday && (
                    <span
                      className={`h-1 w-1 rounded-full mt-0.5 ${
                        isSelected ? 'bg-[#F7C8D3]' : 'bg-[#B46A72]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 border-t border-[#2D3A47]/10 pt-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#2D3A47]/70 mb-1.5">
              <span>Holidays this month</span>
              <span className="text-[10px] text-[#B46A72]">
                {holidaySource === 'calendarific' ? 'Calendarific API' : 'Calendarific'}
              </span>
            </div>
            {monthHolidays.length === 0 ? (
              <p className="text-xs text-[#2D3A47]/65">
                No public holidays in {MONTH_NAMES[viewMonth]}.
              </p>
            ) : (
              <ul className="space-y-1 max-h-24 overflow-y-auto">
                {monthHolidays.map((h) => (
                  <li
                    key={h.date}
                    className="flex items-center justify-between text-xs text-[#2D3A47]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onChangeDate(h.date);
                        setOpen(false);
                      }}
                      className="text-left font-medium hover:text-[#B46A72] truncate"
                    >
                      {h.name}
                    </button>
                    <span className="ml-2 shrink-0 text-[11px] text-[#2D3A47]/70">
                      {h.date.slice(8, 10)} {MONTH_NAMES[viewMonth].slice(0, 3)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
