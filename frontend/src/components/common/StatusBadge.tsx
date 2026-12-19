export type BadgeTone = 'teal' | 'emerald' | 'amber' | 'rose' | 'slate' | 'sky';

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  dot?: boolean;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  teal: 'border-orange-200 bg-orange-50 text-[#EA580C]',
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  amber: 'border-amber-200 bg-amber-50 text-amber-700',
  rose: 'border-rose-200 bg-rose-50 text-rose-700',
  slate: 'border-[#E8E7E4] bg-[#F4F2EF] text-[#6B7280]',
  sky: 'border-sky-200 bg-sky-50 text-sky-700',
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  teal: 'bg-[#F97316]',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  slate: 'bg-[#6B7280]',
  sky: 'bg-sky-500',
};

export default function StatusBadge({
  label,
  tone = 'slate',
  dot = false,
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[tone]}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[tone]}`} />}
      {label}
    </span>
  );
}
