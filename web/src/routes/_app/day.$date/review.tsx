import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { PenLineIcon, SparklesIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { SubScreen } from '@/components/screen';
import { SnippetCard } from '@/components/snippet-card';
import { Button } from '@/components/ui/button';
import { Card, EmptyState } from '@/components/ui/card';
import { focusEnd, TextArea } from '@/components/ui/field';
import { useLocalDate } from '@/hooks/use-local-date';
import { dayLink } from '@/lib/days/flow';
import { dayKeys } from '@/lib/days/queries';
import type { Snippet } from '@/lib/db';
import { fullDay, plural } from '@/lib/format';
import { snippetsRepo, useSnippetsByDate } from '@/lib/snippets';
import { syncEngine } from '@/lib/sync';

export const Route = createFileRoute('/_app/day/$date/review')({ component: Review });

/** Step 1: look over the day's snippets, fix or drop any, then hand them to the AI. */
function Review() {
  const { date } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isToday = useLocalDate() === date;
  const snippets = useSnippetsByDate(date);
  const [editing, setEditing] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [syncFailed, setSyncFailed] = useState(false);
  const count = snippets?.length ?? 0;

  // The AI reads the server's copy, so every local edit has to land there first.
  const start = async () => {
    setStarting(true);
    setSyncFailed(false);
    const synced = await syncEngine.flush();
    setStarting(false);
    if (!synced) return setSyncFailed(true);
    await queryClient.invalidateQueries({ queryKey: dayKeys.detail(date) });
    await navigate(dayLink(date, 'interview'));
  };

  return (
    <SubScreen
      title="Review"
      back={isToday ? '/' : '/days'}
      backLabel={isToday ? 'Today' : 'Days'}
      footer={
        <>
          {syncFailed && (
            <p role="alert" className="text-center text-sm text-danger">
              Couldn’t sync your snippets. Check your connection and try again.
            </p>
          )}
          <Button
            size="lg"
            icon={SparklesIcon}
            loading={starting}
            disabled={count === 0 || editing !== null}
            onClick={() => void start()}
          >
            {syncFailed ? 'Try again' : 'Start journaling'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-1">
        <p className="eyebrow">{fullDay(date)}</p>
        {count > 0 && (
          <>
            <h2 className="text-2xl font-semibold">{plural(count, 'snippet')}</h2>
            <p className="text-ink-2">Fix or delete anything before the AI reads them.</p>
          </>
        )}
      </div>
      {snippets && count === 0 && (
        <EmptyState
          icon={PenLineIcon}
          title="No snippets for this day"
          description="Capture a moment or two first, then come back to write the entry."
          // Capture always files under today.
          actionLabel={isToday ? 'Capture a snippet' : undefined}
          onAction={() => void navigate({ to: '/' })}
        />
      )}
      {snippets?.map((snippet) =>
        editing === snippet.clientId ? (
          <SnippetEditor
            key={snippet.clientId}
            snippet={snippet}
            onDone={() => setEditing(null)}
          />
        ) : (
          <SnippetCard
            key={snippet.clientId}
            snippet={snippet}
            onEdit={() => setEditing(snippet.clientId)}
          />
        ),
      )}
    </SubScreen>
  );
}

function SnippetEditor({ snippet, onDone }: { snippet: Snippet; onDone: () => void }) {
  const [text, setText] = useState(snippet.text);

  const save = async () => {
    try {
      await snippetsRepo.edit(snippet.clientId, text);
      onDone();
    } catch {
      toast.error('Couldn’t save the snippet. Your text is still in the box.');
    }
  };

  return (
    <Card>
      <TextArea
        ref={focusEnd}
        aria-label="Edit snippet"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button disabled={!text.trim()} onClick={() => void save()}>
          Save
        </Button>
      </div>
    </Card>
  );
}
