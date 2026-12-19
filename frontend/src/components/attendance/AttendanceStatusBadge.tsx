interface AttendanceStatusBadgeProps {
  status: string;
}

const STYLE_MAP: Record<string, { label: string; classes: string; dot: string }> = {
  PRESENT: {
    label: 'Present',
    classes: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    dot: 'bg-emerald-600',
  },
  ABSENT: {
    label: 'Absent',
    classes: 'border-rose-300 bg-rose-50 text-rose-900',
    dot: 'bg-rose-600',
  },
  LATE: {
    label: 'Late',
    classes: 'border-orange-300 bg-orange-50 text-orange-900',
    dot: 'bg-orange-600',
  },
  HALF_DAY: {
    label: 'Half Day',
    classes: 'border-amber-300 bg-amber-50 text-amber-900',
    dot: 'bg-amber-600',
  },
  ON_LEAVE: {
    label: 'On Leave',
    classes: 'border-sky-300 bg-sky-50 text-sky-900',
    dot: 'bg-sky-600',
  },
  NOT_MARKED: {
    label: 'Not Marked',
    classes: 'border-[#E4DCCB] bg-[#FFF7E6] text-[#2D3A47]',
    dot: 'bg-[#4B5563]',
  },
};

export default function AttendanceStatusBadge({
  status,
}: AttendanceStatusBadgeProps) {
  const cfg = STYLE_MAP[status] || STYLE_MAP.NOT_MARKED;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}
