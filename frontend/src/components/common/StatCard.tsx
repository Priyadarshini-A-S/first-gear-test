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
  teal: 'bg-teal-50 text-[#0D9488] ring-1 ring-teal-100',
  emerald: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
  amber: 'bg-amber-50 text-amber-700 ring-1 ring-amber-100',
  rose: 'bg-rose-50 text-rose-700 ring-1 ring-rose-100',
  navy: 'bg-slate-100 text-[#0F172A] ring-1 ring-slate-200/80',
};

export default function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'teal',
}: StatCardProps) {
  return (
    <div className="flex h-full items-start justify-between gap-4 rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs transition-colors hover:border-slate-300/80">
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium uppercase tracking-wider text-slate-500">
          {label}
        </p>
        <p className="mt-2 text-2xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
          {value}
        </p>
        {detail && (
          <p className="mt-1 truncate text-xs text-slate-500">{detail}</p>
        )}
      </div>
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${ICON_TONE_CLASSES[tone]}`}
      >
        <Icon className="h-5 w-5" />
      </div>
    </div>
  );
}
