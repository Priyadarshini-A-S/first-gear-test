import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface ContentCardProps {
  title?: string;
  subtitle?: string;
  icon?: LucideIcon;
  headerAction?: ReactNode;
  children: ReactNode;
  className?: string;
  noPadding?: boolean;
}

export default function ContentCard({
  title,
  subtitle,
  icon: Icon,
  headerAction,
  children,
  className = '',
  noPadding = false,
}: ContentCardProps) {
  return (
    <section
      className={`rounded-xl border border-slate-200/90 bg-white shadow-xs ${className}`}
    >
      {(title || headerAction) && (
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            {title && (
              <h3 className="text-base font-semibold tracking-tight text-[#0F172A]">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
            )}
          </div>
          {headerAction ? (
            <div className="shrink-0">{headerAction}</div>
          ) : (
            Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          )}
        </div>
      )}
      <div className={noPadding ? '' : 'p-5'}>{children}</div>
    </section>
  );
}
