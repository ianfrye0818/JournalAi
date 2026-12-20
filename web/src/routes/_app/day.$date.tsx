import { createFileRoute, Navigate, Outlet } from '@tanstack/react-router';

import { formatLocalDate, parseLocalDate } from '@/lib/dates';

/**
 * One journal day: its page (`index`) and the end-of-day flow review → interview → draft. Screens
 * resume from the day's server status (see `stepForStatus`), so any of them can be first.
 */
export const Route = createFileRoute('/_app/day/$date')({ component: DayLayout });

function isDate(value: string): boolean {
  try {
    // Formatting back catches dates like 2026-02-31, which JavaScript rolls over.
    return formatLocalDate(parseLocalDate(value)) === value;
  } catch {
    return false;
  }
}

function DayLayout() {
  const { date } = Route.useParams();
  return isDate(date) ? <Outlet key={date} /> : <Navigate to="/days" replace />;
}
