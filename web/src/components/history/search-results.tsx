import { SearchIcon } from 'lucide-react';

import { RetryCard } from '@/components/day/retry-card';
import { DayLinkCard } from '@/components/history/day-link-card';
import { Card, EmptyState, Skeleton } from '@/components/ui/card';
import { formatDay, plural } from '@/lib/format';
import { excerpt } from '@/lib/history/excerpt';
import { useEntrySearch } from '@/lib/history/queries';

/** Entries matching `q` (already debounced), newest first. */
export function SearchResults({ q }: { q: string }) {
  const search = useEntrySearch(q);

  if (search.isPending) {
    return [0, 1].map((i) => (
      <Card key={i}>
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-5 w-3/5" />
        <Skeleton />
      </Card>
    ));
  }
  if (search.isError) {
    return (
      <RetryCard error={search.error} title="Search failed" onRetry={() => void search.refetch()} />
    );
  }

  const { hits, source } = search.data;
  return (
    <>
      {source === 'local' && (
        <p role="status" className="text-sm text-ink-2">
          You’re offline, so only entries saved on this device were searched.
        </p>
      )}
      {hits.length === 0 ? (
        <EmptyState
          icon={SearchIcon}
          title="No matches"
          description={`No entry mentions “${q}”.`}
        />
      ) : (
        <p role="status" className="text-sm text-ink-2">
          {plural(hits.length, 'entry', 'entries')}
        </p>
      )}
      {hits.map(({ date, title, body }) => {
        const { before, match, after } = excerpt(body, q);
        return (
          <DayLinkCard key={date} date={date}>
            <p className="eyebrow">
              {formatDay(date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
            </p>
            <h2 className="text-lg font-semibold">{title ?? 'Untitled'}</h2>
            <p className="line-clamp-3 text-sm text-ink-2">
              {before}
              {match && <mark className="bg-transparent font-semibold text-ink">{match}</mark>}
              {after}
            </p>
          </DayLinkCard>
        );
      })}
    </>
  );
}
