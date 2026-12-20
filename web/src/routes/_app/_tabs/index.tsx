import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { ArrowUpIcon, CheckIcon, PenLineIcon } from 'lucide-react';
import { useRef, useState, type KeyboardEvent } from 'react';
import { toast } from 'sonner';

import { WrapUpCard } from '@/components/day/wrap-up-card';
import { AddPhotos } from '@/components/photos/add-photos';
import { PhotoGrid } from '@/components/photos/photo-grid';
import { Screen } from '@/components/screen';
import { SnippetCard } from '@/components/snippet-card';
import { SyncStatus } from '@/components/sync-status';
import { Button, IconButton } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/card';
import { useLocalDate } from '@/hooks/use-local-date';
import { localDate } from '@/lib/dates';
import { afterCapture } from '@/lib/days/after-capture';
import { dayLink } from '@/lib/days/flow';
import type { Snippet } from '@/lib/db';
import { fullDay, plural } from '@/lib/format';
import { getSettings, updateSettings, useSettings } from '@/lib/settings';
import { usePhotosByDate } from '@/lib/photos';
import { snippetsRepo, useSnippetsByDate } from '@/lib/snippets';

export const Route = createFileRoute('/_app/_tabs/')({ component: Today });

function Today() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = useLocalDate();
  const snippets = useSnippetsByDate(today);
  const photos = usePhotosByDate(today);
  const { composerDraft } = useSettings();
  const input = useRef<HTMLTextAreaElement>(null);
  const [editing, setEditing] = useState<{ clientId: string; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // A new snippet's text survives the app being closed; an edit only lasts as long as the screen.
  const text = editing?.text ?? composerDraft;
  const setText = (next: string) =>
    editing ? setEditing({ ...editing, text: next }) : updateSettings({ composerDraft: next });

  const submit = async () => {
    if (!text.trim() || saving) return;
    setSaving(true);
    try {
      if (editing) {
        await snippetsRepo.edit(editing.clientId, text);
        setEditing(null);
      } else {
        await addSnippet();
      }
    } catch {
      toast.error('Couldn’t save the snippet. Your text is still in the box.');
    } finally {
      setSaving(false);
    }
  };

  const addSnippet = async () => {
    // Emptied before saving, so typing the next one right away isn't wiped by this one finishing.
    updateSettings({ composerDraft: '' });
    let snippet: Snippet;
    try {
      snippet = await snippetsRepo.add(text);
    } catch (err) {
      const typed = getSettings().composerDraft;
      updateSettings({ composerDraft: typed ? `${text}\n${typed}` : text });
      throw err;
    }
    const { localDate: day } = snippet;
    requestAnimationFrame(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }),
    );
    void afterCapture(queryClient, day).then((reopened) => {
      if (reopened) void navigate(dayLink(day, 'draft'));
    });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void submit();
    }
    if (event.key === 'Escape') setEditing(null);
  };

  const edit = ({ clientId, text: current }: Snippet) => {
    setEditing({ clientId, text: current });
    input.current?.focus();
  };

  return (
    <>
      <Screen
        eyebrow={fullDay(today)}
        title="Today"
        className="gap-2 pb-[calc(var(--tabbar)+8rem)]"
        headerRight={
          <div className="flex shrink-0 flex-col items-end gap-0.5">
            <SyncStatus />
            {!!snippets?.length && (
              <p className="text-sm text-ink-2">{plural(snippets.length, 'snippet')}</p>
            )}
          </div>
        }
      >
        {snippets?.length === 0 && photos?.length === 0 && (
          <EmptyState
            icon={PenLineIcon}
            title="Nothing captured yet"
            description="Jot down moments as they happen. Tonight they become your entry."
          />
        )}
        {snippets?.map((snippet) => (
          <SnippetCard
            key={snippet.clientId}
            snippet={snippet}
            editing={editing?.clientId === snippet.clientId}
            onEdit={() => edit(snippet)}
            onDeleted={() =>
              setEditing((current) => (current?.clientId === snippet.clientId ? null : current))
            }
          />
        ))}
        <PhotoGrid date={today} />
        {!!snippets?.length && (
          <div className="mt-3">
            <WrapUpCard date={today} />
          </div>
        )}
      </Screen>

      <div className="pointer-events-none fixed inset-x-0 bottom-(--tabbar) in-data-keyboard:bottom-(--keyboard) z-20 bg-linear-to-t from-page via-page to-transparent pt-6 pb-2">
        <div className="page-x">
          <div className="pointer-events-auto rounded-3xl border border-line bg-surface p-1.5 shadow-sm focus-within:border-accent">
            {editing && (
              <div className="flex items-center justify-between pl-3 text-sm font-semibold text-accent">
                Editing snippet
                <Button variant="ghost" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
              </div>
            )}
            <div className="flex items-end gap-1">
              {!editing && (
                <AddPhotos date={() => localDate(new Date(), getSettings().rolloverHour)}>
                  {({ icon, busy, onClick }) => (
                    <IconButton
                      icon={icon}
                      label={busy ? 'Adding photos…' : 'Add photos'}
                      aria-busy={busy}
                      className={busy ? 'animate-pulse' : undefined}
                      disabled={busy}
                      onClick={onClick}
                    />
                  )}
                </AddPhotos>
              )}
              <textarea
                ref={input}
                rows={1}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={onKeyDown}
                aria-label={editing ? 'Edit snippet' : 'New snippet'}
                placeholder="What’s happening?"
                className="field-sizing-content max-h-40 min-h-11 flex-1 resize-none bg-transparent py-2.5 pl-2 placeholder:text-ink-3 focus:outline-none"
              />
              <IconButton
                filled
                icon={editing ? CheckIcon : ArrowUpIcon}
                label={editing ? 'Save changes' : 'Add snippet'}
                disabled={!text.trim() || saving}
                // Keeps the keyboard up for the next one.
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => void submit()}
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
