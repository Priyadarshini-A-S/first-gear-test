export type BadgeTone = 'teal' | 'emerald' | 'amber' | 'rose' | 'slate' | 'sky';

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  dot?: boolean;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  teal: 'border-[#B46A72]/40 bg-[#F7C8D3]/45 text-[#2D3A47]',
  emerald: 'border-[#A8B58A] bg-[#A8B58A]/30 text-[#2D3A47]',
  amber: 'border-[#B46A72]/50 bg-[#FFF7E6] text-[#2D3A47]',
  rose: 'border-rose-300 bg-rose-50 text-rose-900',
  slate: 'border-[#A9B7C6] bg-[#A9B7C6]/25 text-[#2D3A47]',
  sky: 'border-[#A9B7C6] bg-[#A9B7C6]/35 text-[#2D3A47]',
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  teal: 'bg-[#B46A72]',
  emerald: 'bg-[#5F7143]',
  amber: 'bg-[#B46A72]',
  rose: 'bg-rose-700',
  slate: 'bg-[#2D3A47]',
  sky: 'bg-[#2D3A47]',
};

export default function StatusBadge({
  label,
  tone = 'slate',
  dot = false,
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONE_CLASSES[tone]}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[tone]}`} />}
      {label}
    </span>
  );
}
