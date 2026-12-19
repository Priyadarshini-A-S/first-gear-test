import type { ReactNode } from 'react';
import { Search } from 'lucide-react';

interface SearchFilterBarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filters?: ReactNode;
}

export default function SearchFilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  filters,
}: SearchFilterBarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[#E8E7E4] bg-white p-3.5 shadow-xs md:flex-row md:items-center md:justify-between">
      <div className="relative flex-1 md:max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
        <input
          type="text"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="block h-9.5 w-full rounded-xl border border-[#E8E7E4] bg-[#F4F2EF]/60 pl-9 pr-3 text-sm text-[#111827] placeholder:text-[#6B7280] focus:border-[#F97316] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F97316]/20 transition-colors"
        />
      </div>

      {filters && (
        <div className="flex flex-wrap items-center gap-2.5">{filters}</div>
      )}
    </div>
  );
}
