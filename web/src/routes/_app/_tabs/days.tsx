import { createFileRoute } from '@tanstack/react-router';
import { BookOpenIcon, FlameIcon, ShareIcon, XIcon } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import { describeError, RetryCard } from '@/components/day/retry-card';
import { DayLinkCard } from '@/components/history/day-link-card';
import { MonthCalendar, StatusDot, statusLabels } from '@/components/history/month-calendar';
import { SearchResults } from '@/components/history/search-results';
import { Screen } from '@/components/screen';
import { Button, IconButton } from '@/components/ui/button';
import { Card, EmptyState, Skeleton } from '@/components/ui/card';
import { TextField } from '@/components/ui/field';
import { useLocalDate } from '@/hooks/use-local-date';
import { ApiError } from '@/lib/api/client';
import { useDayList } from '@/lib/days/queries';
import { exportMonth } from '@/lib/export/actions';
import { formatDay, plural } from '@/lib/format';
import { finalizedStreak, monthOf } from '@/lib/history/calendar';
import type { HistoryDay } from '@/lib/history/days';
import { useHistory } from '@/lib/history/queries';

type Search = { month?: string };

export const Route = createFileRoute('/_app/_tabs/days')({
  // In the URL so coming back from a day returns to the same month.
  validateSearch: ({ month }: Record<string, unknown>): Search =>
    typeof month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? { month } : {},
  component: Days,
});

const SEARCH_DEBOUNCE_MS = 300;

/**
 * History: a month calendar over the days list, plus search. Everything renders from the copy on
 * this device, so past days load offline; the server list refreshes it in the background.
 */
function Days() {
  const today = useLocalDate();
  const navigate = Route.useNavigate();
  const { month = monthOf(today) } = Route.useSearch();
  const refresh = useDayList();
  const { days, loaded } = useHistory();
  const [query, setQuery] = useState('');
  const debounced = useDebounced(query.trim(), SEARCH_DEBOUNCE_MS);
  // Typing waits for a pause; clearing goes back to the calendar at once.
  const q = useDeferredValue(query.trim() ? debounced : '');
  const streak = useMemo(
    () =>
      finalizedStreak(
        new Set(days.filter((d) => d.status === 'finalized').map((d) => d.date)),
        today,
      ),
    [days, today],
  );

  let body;
  if (q) {
    body = <SearchResults q={q} />;
  } else if (!loaded || (days.length === 0 && refresh.isPending)) {
    body = [0, 1, 2].map((i) => (
      <Card key={i}>
        <Skeleton className="h-3 w-2/5" />
        <Skeleton className="h-5 w-3/4" />
      </Card>
    ));
  } else if (days.length === 0 && refresh.isError) {
    body = (
      <RetryCard
        error={refresh.error}
        title="Couldn’t load your days"
        onRetry={() => void refresh.refetch()}
      />
    );
  } else if (days.length === 0) {
    body = (
      <EmptyState
        icon={BookOpenIcon}
        title="No entries yet"
        description="Days you capture and wrap up show up here, newest first."
      />
    );
  } else {
    body = (
      <>
        {refresh.isError && (
          <div role="status" className="flex items-center gap-2 text-sm text-ink-2">
            <p className="flex-1">
              {refresh.error instanceof ApiError && refresh.error.isNetworkError
                ? 'You’re offline. Showing days saved on this device.'
                : `Couldn’t refresh: ${describeError(refresh.error)}`}
            </p>
            <Button
              variant="ghost"
              loading={refresh.isFetching}
              onClick={() => void refresh.refetch()}
            >
              Retry
            </Button>
          </div>
        )}
        <Month
          month={month}
          days={days}
          today={today}
          onChangeMonth={(next) =>
            void navigate({ search: { month: next }, replace: true, resetScroll: false })
          }
        />
      </>
    );
  }

  return (
    <Screen
      eyebrow="Your journal"
      title="Days"
      headerRight={
        streak > 0 && (
          <p className="mb-2 flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent">
            <FlameIcon aria-hidden className="size-4" />
            {plural(streak, 'day')}
            <span className="sr-only"> in a row finalized</span>
          </p>
        )
      }
    >
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <TextField
            type="search"
            enterKeyHint="search"
            aria-label="Search entries"
            placeholder="Search entries"
            maxLength={200}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="[&::-webkit-search-cancel-button]:hidden"
          />
        </div>
        {query && <IconButton icon={XIcon} label="Clear search" onClick={() => setQuery('')} />}
      </div>
      {body}
    </Screen>
  );
}

type MonthProps = {
  month: string;
  days: HistoryDay[];
  today: string;
  onChangeMonth: (month: string) => void;
};

function Month({ month, days, today, onChangeMonth }: MonthProps) {
  const [exporting, setExporting] = useState(false);
  const byDate = useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);
  const inMonth = days.filter((d) => monthOf(d.date) === month);
  const monthName = formatDay(`${month}-01`, { month: 'long' });

  return (
    <>
      <MonthCalendar month={month} onChangeMonth={onChangeMonth} days={byDate} today={today} />
      {inMonth.some((d) => d.status === 'finalized') && (
        <Button
          variant="ghost"
          icon={ShareIcon}
          className="-my-2 self-end"
          loading={exporting}
          onClick={() => {
            setExporting(true);
            void exportMonth(month).finally(() => setExporting(false));
          }}
        >
          Export {monthName}
        </Button>
      )}
      {inMonth.length === 0 && (
        <p className="py-4 text-center text-ink-2">Nothing captured in {monthName}.</p>
      )}
      {inMonth.map(({ date, status, snippetCount, photoCount, entryTitle }) => (
        <DayLinkCard key={date} date={date}>
          <div className="flex items-center justify-between gap-2">
            <p className="eyebrow">
              {formatDay(date, { weekday: 'short', month: 'short', day: 'numeric' })}
            </p>
            <p className="flex items-center gap-1.5 text-sm text-ink-3">
              <StatusDot status={status} />
              {statusLabels[status]}
            </p>
          </div>
          <h2 className={`text-lg font-semibold ${entryTitle ? '' : 'text-ink-2'}`}>
            {entryTitle ??
              (snippetCount === 0 && photoCount
                ? plural(photoCount, 'photo')
                : plural(snippetCount, 'snippet'))}
          </h2>
        </DayLinkCard>
      ))}
    </>
  );
}

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}
