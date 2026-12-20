import { createFileRoute, useNavigate } from '@tanstack/react-router';
import {
  CalendarIcon,
  LockOpenIcon,
  MessageSquareTextIcon,
  PencilIcon,
  ShareIcon,
  SparklesIcon,
} from 'lucide-react';
import { useState } from 'react';

import { EntryExtras } from '@/components/day/entry-extras';
import { EntryTags } from '@/components/day/entry-tags';
import { describeError, ErrorNote, RetryCard } from '@/components/day/retry-card';
import { MarkdownView } from '@/components/markdown-view';
import { AddPhotos } from '@/components/photos/add-photos';
import { PhotoGrid } from '@/components/photos/photo-grid';
import { SubScreen } from '@/components/screen';
import { SnippetCard } from '@/components/snippet-card';
import { Button } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { ApiError } from '@/lib/api/client';
import { dayLink, stepForStatus } from '@/lib/days/flow';
import { useDay, useReopenDay } from '@/lib/days/queries';
import { exportDay } from '@/lib/export/actions';
import { formatDay } from '@/lib/format';
import { useCachedDay } from '@/lib/history/cache';
import { usePhotosByDate } from '@/lib/photos';
import { useSnippetsByDate } from '@/lib/snippets';
import { fromRemote } from '@/lib/sync/merge';

export const Route = createFileRoute('/_app/day/$date/')({ component: DayPage });

/**
 * One day's page: the entry as written, the snippets behind it, and what you can do next. Reads
 * from the server when it can and from this device when it can't, so past days open offline.
 */
function DayPage() {
  const { date } = Route.useParams();
  const navigate = useNavigate();
  const day = useDay(date);
  const cached = useCachedDay(date);
  const local = useSnippetsByDate(date);
  const photos = usePhotosByDate(date);
  const reopen = useReopenDay(date);
  const [showSnippets, setShowSnippets] = useState(false);
  const [exporting, setExporting] = useState(false);

  const entry = day.data?.entry ?? cached?.entry ?? null;
  const status = day.data?.status ?? cached?.day?.status ?? 'open';
  // Snippets live on the device; until a new device's first pull lands, use the server's copy.
  const snippets = local?.length
    ? local
    : (day.data?.snippets ?? []).filter((s) => !s.deletedAt).map(fromRemote);
  const empty = !entry && snippets.length === 0 && !photos?.length;

  const snippetList = snippets.map((s) => <SnippetCard key={s.clientId} snippet={s} />);

  let footer;
  if (status === 'finalized') {
    footer = (
      <>
        <ErrorNote error={reopen.error} />
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            size="lg"
            icon={LockOpenIcon}
            loading={reopen.isPending}
            onClick={() =>
              reopen.mutate(undefined, { onSuccess: () => void navigate(dayLink(date, 'draft')) })
            }
          >
            Reopen
          </Button>
          <Button
            variant="secondary"
            size="lg"
            icon={ShareIcon}
            loading={exporting}
            disabled={!entry}
            onClick={() => {
              if (!entry) return;
              setExporting(true);
              void exportDay(date, entry, day.data).finally(() => setExporting(false));
            }}
          >
            Export
          </Button>
        </div>
      </>
    );
  } else {
    const label = { open: 'Wrap up this day', interviewing: 'Continue', drafted: 'Edit entry' };
    footer = (
      <Button
        size="lg"
        icon={status === 'drafted' ? PencilIcon : SparklesIcon}
        onClick={() => void navigate(dayLink(date, stepForStatus(status)))}
      >
        {label[status]}
      </Button>
    );
  }

  return (
    <SubScreen
      title={formatDay(date, { month: 'short', day: 'numeric', year: 'numeric' })}
      back="/days"
      backLabel="Days"
      footer={entry || snippets.length > 0 ? footer : undefined}
    >
      {empty ? (
        day.isPending || !cached || !local || !photos ? (
          <>
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-9 w-2/3" />
            <Skeleton />
            <Skeleton />
            <Skeleton />
          </>
        ) : day.isError ? (
          <RetryCard
            error={day.error}
            title="Couldn’t load this day"
            onRetry={() => void day.refetch()}
          />
        ) : (
          <EmptyState
            icon={CalendarIcon}
            title="Nothing here"
            description="No snippets or entry for this day."
          />
        )
      ) : (
        <>
          {day.isError && (
            <p role="status" className="text-sm text-ink-2">
              {day.error instanceof ApiError && day.error.isNetworkError
                ? 'You’re offline. Showing the copy saved on this device.'
                : `Couldn’t refresh: ${describeError(day.error)}`}
            </p>
          )}
          <div className="flex flex-col gap-1">
            <p className="eyebrow">{formatDay(date, { weekday: 'long' })}</p>
            {entry?.title && <h2 className="display">{entry.title}</h2>}
          </div>
          {entry ? (
            <>
              <EntryExtras inspiration={entry.inspiration} weather={entry.weather} />
              <MarkdownView source={entry.body} />
              <PhotoGrid date={date} />
              <EntryTags tags={entry.tags} mood={entry.mood} />
              <AddPhotos date={() => date}>
                {({ icon, busy, onClick }) => (
                  <Chip
                    className="self-start"
                    icon={icon}
                    label={busy ? 'Adding…' : 'Add photos'}
                    disabled={busy}
                    onClick={onClick}
                  />
                )}
              </AddPhotos>
              {snippets.length > 0 && (
                <Chip
                  className="self-start"
                  icon={MessageSquareTextIcon}
                  label={`${showSnippets ? 'Hide' : 'Show'} snippets (${snippets.length})`}
                  selected={showSnippets}
                  onClick={() => setShowSnippets((v) => !v)}
                />
              )}
              {showSnippets && snippetList}
            </>
          ) : (
            <>
              <p className="text-ink-2">
                {status === 'interviewing'
                  ? 'You’re partway through the questions for this day.'
                  : snippets.length > 0
                    ? 'No entry yet. Wrap up the day to have one written from your snippets.'
                    : 'No entry for this day, just photos.'}
              </p>
              {snippetList}
              <PhotoGrid date={date} />
              <AddPhotos date={() => date}>
                {({ icon, busy, onClick }) => (
                  <Chip
                    className="self-start"
                    icon={icon}
                    label={busy ? 'Adding…' : 'Add photos'}
                    disabled={busy}
                    onClick={onClick}
                  />
                )}
              </AddPhotos>
            </>
          )}
        </>
      )}
    </SubScreen>
  );
}
