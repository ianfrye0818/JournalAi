import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { CheckIcon, PencilIcon, SparklesIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { AiProgress, progressCopy } from '@/components/day/ai-progress';
import { EntryExtras } from '@/components/day/entry-extras';
import { EntryTags } from '@/components/day/entry-tags';
import { FeedbackSheet } from '@/components/day/feedback-sheet';
import { describeError, ErrorNote, RetryCard } from '@/components/day/retry-card';
import { MarkdownView } from '@/components/markdown-view';
import { AddPhotos } from '@/components/photos/add-photos';
import { PhotoGrid } from '@/components/photos/photo-grid';
import { SubScreen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { TextArea, TextField } from '@/components/ui/field';
import { useLocalDate } from '@/hooks/use-local-date';
import type { Entry } from '@/lib/api/types';
import {
  aiMutationKeys,
  useDay,
  useDraftEntry,
  useFinalizeDay,
  useReopenDay,
  useUpdateEntry,
} from '@/lib/days/queries';
import { fullDay } from '@/lib/format';

export const Route = createFileRoute('/_app/day/$date/draft')({ component: Draft });

const AUTOSAVE_MS = 1_500;

/** Step 3: read the AI's draft, edit it as markdown, regenerate with feedback, and finalize. */
function Draft() {
  const { date } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isToday = useLocalDate() === date;
  const day = useDay(date);
  const draft = useDraftEntry(date);
  const finalize = useFinalizeDay(date);
  const reopen = useReopenDay(date);
  const [editing, setEditing] = useState(false);
  const [feedback, setFeedback] = useState(false);
  const requested = useRef(false);

  const entry = day.data?.entry ?? null;
  const back = isToday
    ? ({ back: '/', backLabel: 'Today' } as const)
    : ({ back: '/days', backLabel: 'Days' } as const);

  // Arriving without an entry (straight from the interview, or "Skip to draft") writes one.
  useEffect(() => {
    if (!day.data || day.data.entry || day.isFetching || requested.current) return;
    requested.current = true;
    // A draft started before leaving and coming back is still on its way.
    if (queryClient.isMutating({ mutationKey: aiMutationKeys.draft(date) }) > 0) return;
    draft.mutate(undefined);
    // draft.mutate is stable; only the loaded day matters.
  }, [day.data, day.isFetching]);

  if (!entry) {
    return (
      <SubScreen title="Your entry" {...back}>
        {day.isError && !day.data ? (
          <RetryCard
            error={day.error}
            title="Couldn’t load this day"
            onRetry={() => void day.refetch()}
          />
        ) : draft.isError ? (
          <RetryCard
            error={draft.error}
            title="Couldn’t write the entry"
            onRetry={() => draft.mutate(undefined)}
          />
        ) : (
          <AiProgress
            key={String(day.isPending)}
            messages={day.isPending ? progressCopy.open : progressCopy.draft}
            lines={8}
          />
        )}
      </SubScreen>
    );
  }

  if (editing) return <EntryEditor date={date} entry={entry} onDone={() => setEditing(false)} />;

  const footer =
    day.data?.status === 'finalized' ? (
      <>
        <p className="text-center text-sm text-ink-2">Finalized. Reopen it to make changes.</p>
        <ErrorNote error={reopen.error} />
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            size="lg"
            loading={reopen.isPending}
            onClick={() => reopen.mutate()}
          >
            Reopen
          </Button>
          <Button size="lg" onClick={() => void navigate({ to: back.back })}>
            Done
          </Button>
        </div>
      </>
    ) : (
      <>
        <ErrorNote error={finalize.error} />
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            icon={PencilIcon}
            disabled={finalize.isPending}
            onClick={() => setEditing(true)}
          >
            Edit
          </Button>
          <Button
            variant="secondary"
            icon={SparklesIcon}
            disabled={finalize.isPending}
            onClick={() => setFeedback(true)}
          >
            Regenerate
          </Button>
        </div>
        <Button
          size="lg"
          icon={CheckIcon}
          loading={finalize.isPending}
          onClick={() =>
            finalize.mutate(undefined, { onSuccess: () => void navigate({ to: back.back }) })
          }
        >
          Finalize
        </Button>
      </>
    );

  return (
    <SubScreen title="Your entry" {...back} footer={footer}>
      <div className="flex flex-col gap-1">
        <p className="eyebrow">{fullDay(date)}</p>
        {entry.title && <h2 className="display">{entry.title}</h2>}
      </div>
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
      <FeedbackSheet
        date={date}
        entry={entry}
        open={feedback}
        onClose={() => setFeedback(false)}
      />
    </SubScreen>
  );
}

/**
 * Markdown editor for the entry. Saves on its own once typing pauses, and at once when the editor
 * closes or the app goes to the background, so leaving mid-edit keeps the text.
 */
function EntryEditor({ date, entry, onDone }: { date: string; entry: Entry; onDone: () => void }) {
  const isToday = useLocalDate() === date;
  const update = useUpdateEntry(date);
  const [title, setTitle] = useState(entry.title ?? '');
  const [body, setBody] = useState(entry.body);

  // Compare trimmed: the server trims titles, and an untrimmed compare would never settle.
  const dirty = title.trim() !== (entry.title ?? '') || body !== entry.body;
  const valid = body.trim().length > 0;
  const patch = { id: entry.id, patch: { title, body } };

  const unsaved = useRef<typeof patch | null>(null);
  useEffect(() => {
    unsaved.current = dirty && valid ? patch : null;
  });
  useEffect(() => {
    const save = () => {
      if (unsaved.current) update.mutate(unsaved.current);
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') save();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      save();
    };
    // Mount and unmount only; `unsaved` holds the newest edit.
  }, []);

  useEffect(() => {
    if (!dirty || !valid) return;
    const timer = setTimeout(() => update.mutate(patch), AUTOSAVE_MS);
    return () => clearTimeout(timer);
    // Restart the quiet period on every keystroke.
  }, [title, body]);

  const done = async () => {
    if (dirty && valid) {
      try {
        await update.mutateAsync(patch);
      } catch {
        return; // The status line says why.
      }
    }
    unsaved.current = null;
    onDone();
  };

  const status = update.isError
    ? describeError(update.error)
    : update.isPending
      ? 'Saving…'
      : dirty
        ? 'Unsaved changes'
        : 'All changes saved';

  return (
    <SubScreen
      title="Edit entry"
      back={isToday ? '/' : '/days'}
      backLabel={isToday ? 'Today' : 'Days'}
      footer={
        <div className="flex items-center justify-between gap-4">
          <p
            role="status"
            className={`text-sm ${update.isError ? 'text-danger' : 'text-ink-3'}`}
          >
            {status}
          </p>
          <Button loading={update.isPending} disabled={!valid} onClick={() => void done()}>
            Done
          </Button>
        </div>
      }
    >
      <TextField
        label="Title"
        maxLength={200}
        placeholder="Give the day a name"
        className="font-serif text-lg"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <TextArea
        label="Entry"
        hint="Markdown works here: # heading, **bold**, *italic*, - list"
        error={valid ? null : 'The entry needs some text.'}
        className="prose-entry min-h-90"
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
    </SubScreen>
  );
}
