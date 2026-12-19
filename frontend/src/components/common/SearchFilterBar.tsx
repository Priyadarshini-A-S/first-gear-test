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
    <div className="flex flex-col gap-3 rounded-2xl border border-[#E4DCCB] bg-white p-3.5 shadow-xs md:flex-row md:items-center md:justify-between">
      <div className="relative flex-1 md:max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#374151]" />
        <input
          type="text"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="block h-10 w-full rounded-xl border border-[#E4DCCB] bg-white pl-9 pr-3 text-sm text-[#2D3A47] placeholder:text-[#374151] focus:border-[#B46A72] focus:outline-none focus:ring-2 focus:ring-[#B46A72]/25 transition-colors"
        />
      </div>

      {filters && (
        <div className="flex flex-wrap items-center gap-2.5">{filters}</div>
      )}
    </div>
  );
}
