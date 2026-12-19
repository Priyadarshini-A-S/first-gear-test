import type { LucideIcon } from 'lucide-react';

export type StatTone = 'teal' | 'emerald' | 'amber' | 'rose' | 'navy';

interface StatCardProps {
  label: string;
  value: string | number;
  detail?: string;
  icon: LucideIcon;
  tone?: StatTone;
}

const ICON_TONE_CLASSES: Record<StatTone, string> = {
  teal: 'bg-[#F7C8D3]/50 text-[#2D3A47] ring-1 ring-[#F7C8D3]',
  emerald: 'bg-[#A8B58A]/30 text-[#2D3A47] ring-1 ring-[#A8B58A]/60',
  amber: 'bg-[#F7C8D3]/60 text-[#2D3A47] ring-1 ring-[#B46A72]/40',
  rose: 'bg-rose-100 text-rose-900 ring-1 ring-rose-200',
  navy: 'bg-[#A9B7C6]/30 text-[#2D3A47] ring-1 ring-[#A9B7C6]/60',
};

export default function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'teal',
}: StatCardProps) {
  return (
    <div className="flex h-full items-start justify-between gap-4 rounded-2xl border border-[#E4DCCB] bg-white p-5 shadow-xs transition-colors hover:border-[#A9B7C6]">
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold uppercase tracking-wider text-[#374151]">
          {label}
        </p>
        <p className="mt-2 text-2xl font-bold tracking-tight text-[#2D3A47] tabular-nums">
          {value}
        </p>
        {detail && (
          <p className="mt-1 truncate text-xs text-[#374151]">{detail}</p>
        )}
      </div>
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${ICON_TONE_CLASSES[tone]}`}
      >
        <Icon className="h-5 w-5" />
      </div>
    </div>
  );
}
