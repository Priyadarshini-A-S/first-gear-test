import type { HolidayEntry } from '../types/attendance';

const HOLIDAY_CACHE_PREFIX = 'firstgear_holidays_in_';

/**
 * Fallback public holidays for India (2025-2027) used when
 * VITE_CALENDARIFIC_API_KEY is not configured or offline.
 */
const FALLBACK_HOLIDAYS: Record<number, HolidayEntry[]> = {
  2025: [
    { date: '2025-01-26', name: 'Republic Day', type: 'National holiday' },
    { date: '2025-03-14', name: 'Holi', type: 'Observance' },
    { date: '2025-04-18', name: 'Good Friday', type: 'National holiday' },
    { date: '2025-08-15', name: 'Independence Day', type: 'National holiday' },
    { date: '2025-10-02', name: 'Mahatma Gandhi Jayanti', type: 'National holiday' },
    { date: '2025-10-20', name: 'Diwali / Deepavali', type: 'National holiday' },
    { date: '2025-12-25', name: 'Christmas Day', type: 'National holiday' },
  ],
  2026: [
    { date: '2026-01-01', name: "New Year's Day", type: 'Observance' },
    { date: '2026-01-26', name: 'Republic Day', type: 'National holiday' },
    { date: '2026-03-04', name: 'Holi', type: 'Observance' },
    { date: '2026-04-03', name: 'Good Friday', type: 'National holiday' },
    { date: '2026-05-01', name: 'May Day', type: 'Observance' },
    { date: '2026-08-15', name: 'Independence Day', type: 'National holiday' },
    { date: '2026-10-02', name: 'Mahatma Gandhi Jayanti', type: 'National holiday' },
    { date: '2026-10-20', name: 'Dussehra', type: 'National holiday' },
    { date: '2026-11-08', name: 'Diwali / Deepavali', type: 'National holiday' },
    { date: '2026-12-25', name: 'Christmas Day', type: 'National holiday' },
  ],
  2027: [
    { date: '2027-01-01', name: "New Year's Day", type: 'Observance' },
    { date: '2027-01-26', name: 'Republic Day', type: 'National holiday' },
    { date: '2027-03-22', name: 'Holi', type: 'Observance' },
    { date: '2027-03-26', name: 'Good Friday', type: 'National holiday' },
    { date: '2027-08-15', name: 'Independence Day', type: 'National holiday' },
    { date: '2027-10-02', name: 'Mahatma Gandhi Jayanti', type: 'National holiday' },
    { date: '2027-10-29', name: 'Diwali / Deepavali', type: 'National holiday' },
    { date: '2027-12-25', name: 'Christmas Day', type: 'National holiday' },
  ],
};

interface CalendarificHolidayResponse {
  response?: {
    holidays?: Array<{
      name: string;
      description?: string;
      date?: { iso?: string };
      type?: string[];
    }>;
  };
}

export function getCachedOrFallbackHolidays(year: number): HolidayEntry[] {
  try {
    const raw = localStorage.getItem(`${HOLIDAY_CACHE_PREFIX}${year}`);
    if (raw) {
      const parsed = JSON.parse(raw) as HolidayEntry[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return FALLBACK_HOLIDAYS[year] || [];
}

/**
 * Fetches holidays from Calendarific API when VITE_CALENDARIFIC_API_KEY is configured,
 * falling back to cached or built-in holidays if no key is provided.
 */
export async function fetchCalendarificHolidays(
  year: number,
  country = 'IN'
): Promise<{ holidays: HolidayEntry[]; source: 'calendarific' | 'fallback' }> {
  const apiKey = import.meta.env.VITE_CALENDARIFIC_API_KEY as string | undefined;
  const fallback = getCachedOrFallbackHolidays(year);

  if (!apiKey) {
    return { holidays: fallback, source: 'fallback' };
  }

  try {
    const url = `https://calendarific.com/api/v2/holidays?api_key=${encodeURIComponent(
      apiKey
    )}&country=${encodeURIComponent(country)}&year=${year}`;
    const res = await fetch(url);
    if (!res.ok) {
      return { holidays: fallback, source: 'fallback' };
    }
    const json = (await res.json()) as CalendarificHolidayResponse;
    const items = json.response?.holidays || [];
    const mapped: HolidayEntry[] = items
      .filter((h) => Boolean(h.date?.iso))
      .map((h) => ({
        date: (h.date?.iso || '').slice(0, 10),
        name: h.name,
        type: h.type?.[0] || 'Holiday',
        description: h.description,
      }));

    if (mapped.length > 0) {
      try {
        localStorage.setItem(
          `${HOLIDAY_CACHE_PREFIX}${year}`,
          JSON.stringify(mapped)
        );
      } catch {
        // Ignore storage errors
      }
      return { holidays: mapped, source: 'calendarific' };
    }
  } catch {
    // Network or CORS fallback
  }

  return { holidays: fallback, source: 'fallback' };
}
