import { Link } from '@tanstack/react-router';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';

import { IconButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { DayStatus } from '@/lib/api/types';
import { formatDay } from '@/lib/format';
import { monthGrid, monthOf, shiftMonth } from '@/lib/history/calendar';
import type { HistoryDay } from '@/lib/history/days';
import { cn } from '@/lib/utils';

export const statusLabels: Record<DayStatus, string> = {
  open: 'Not started',
  interviewing: 'In progress',
  drafted: 'Drafted',
  finalized: 'Finalized',
};

export function StatusDot({ status }: { status: DayStatus }) {
  return (
    <span
      aria-hidden
      className={cn('size-1.5 rounded-full', status === 'finalized' ? 'bg-accent' : 'bg-ink-3')}
    />
  );
}

// Any Sunday works; only the weekday names are read from it.
const weekdays = Array.from({ length: 7 }, (_, i) =>
  new Date(2026, 9, 25 + i).toLocaleDateString(undefined, { weekday: 'narrow' }),
);

type MonthCalendarProps = {
  /** `YYYY-MM` */
  month: string;
  onChangeMonth: (month: string) => void;
  days: ReadonlyMap<string, HistoryDay>;
  today: string;
};

/** One month of days, each with a status dot. Days with something in them open on tap. */
export function MonthCalendar({ month, onChangeMonth, days, today }: MonthCalendarProps) {
  return (
    <Card>
      <div className="flex items-center justify-between">
        <IconButton
          icon={ChevronLeftIcon}
          label="Previous month"
          onClick={() => onChangeMonth(shiftMonth(month, -1))}
        />
        <h2 aria-live="polite" className="font-semibold">
          {formatDay(`${month}-01`, { month: 'long', year: 'numeric' })}
        </h2>
        <IconButton
          icon={ChevronRightIcon}
          label="Next month"
          disabled={month >= monthOf(today)}
          onClick={() => onChangeMonth(shiftMonth(month, 1))}
        />
      </div>

      <div className="grid grid-cols-7 text-center">
        {weekdays.map((name, i) => (
          <span key={i} aria-hidden className="pb-1 text-sm text-ink-3">
            {name}
          </span>
        ))}
        {monthGrid(month)
          .flat()
          .map((date, i) =>
            date ? (
              <DayCell key={date} date={date} day={days.get(date)} today={today} />
            ) : (
              <span key={`blank-${i}`} />
            ),
          )}
      </div>

      <div aria-hidden className="flex justify-center gap-4 text-sm text-ink-2">
        <span className="flex items-center gap-1.5">
          <StatusDot status="finalized" /> Finalized
        </span>
        <span className="flex items-center gap-1.5">
          <StatusDot status="open" /> In progress
        </span>
      </div>
    </Card>
  );
}

function DayCell({ date, day, today }: { date: string; day?: HistoryDay; today: string }) {
  const cell = 'flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-sm';
  const isToday = date === today;
  const number = (
    <span
      className={cn(
        'flex size-8 items-center justify-center rounded-full',
        isToday && 'border-2 border-accent',
      )}
    >
      {Number(date.slice(8))}
    </span>
  );
  if (!day) {
    return (
      <span className={cn(cell, date > today ? 'text-ink-3 opacity-60' : 'text-ink-2')}>
        {number}
        <span className="size-1.5" />
      </span>
    );
  }
  const spoken = formatDay(date, { weekday: 'long', month: 'long', day: 'numeric' });
  return (
    <Link
      to="/day/$date"
      params={{ date }}
      aria-label={[spoken, isToday && 'today', statusLabels[day.status]].filter(Boolean).join(', ')}
      className={cn(cell, 'font-semibold hover:bg-element')}
    >
      {number}
      <StatusDot status={day.status} />
    </Link>
  );
}
