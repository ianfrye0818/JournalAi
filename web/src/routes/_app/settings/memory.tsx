import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { BrainIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { RetryCard } from '@/components/day/retry-card';
import { SubScreen } from '@/components/screen';
import { Button, IconButton } from '@/components/ui/button';
import { Card, EmptyState, Skeleton } from '@/components/ui/card';
import { confirm } from '@/components/ui/confirm';
import { focusEnd, TextArea } from '@/components/ui/field';
import { ToggleRow } from '@/components/ui/toggle-row';
import { memoriesApi, memoriesQuery } from '@/lib/api/memories';
import type { Memory, MemoryCategory, MemoryPatch } from '@/lib/api/types';
import { formatDay } from '@/lib/format';
import { useAuth } from '@/lib/auth';
import { messageFor } from '@/lib/utils';

export const Route = createFileRoute('/_app/settings/memory')({ component: MemorySettings });

const categories: [MemoryCategory, string][] = [
  ['person', 'People'],
  ['health', 'Health'],
  ['work', 'Work'],
  ['plan', 'Plans'],
  ['home', 'Home'],
  ['interest', 'Interests'],
  ['other', 'Other'],
];

/** What the AI remembers from past days, to fix or remove. */
function MemorySettings() {
  const query = useQuery(memoriesQuery);
  const { user, updateProfile } = useAuth();
  const enabled = user?.memoryEnabled ?? true;
  const toggle = useMutation({
    mutationFn: (memoryEnabled: boolean) => updateProfile({ memoryEnabled }),
    onError: (err) => toast.error(messageFor(err)),
  });
  return (
    <SubScreen title="Memory" back="/settings" backLabel="Settings">
      <p className="text-ink-2">
        After each day ends, the AI keeps a few facts from it so its questions make sense later. Fix
        anything it got wrong.
      </p>
      <Card className="py-2">
        <ToggleRow
          label="Remember things from my journal"
          hint={
            enabled
              ? undefined
              : 'Nothing new is saved, and questions don’t use what’s below. Days you write now stay unread when you turn this back on, unless you edit them later.'
          }
          checked={enabled}
          disabled={!user || toggle.isPending}
          onChange={(on) => toggle.mutate(on)}
        />
      </Card>
      {query.isPending ? (
        <Card>
          <Skeleton />
          <Skeleton className="w-2/3" />
        </Card>
      ) : query.isError ? (
        <RetryCard
          error={query.error}
          title="Couldn’t load memories"
          onRetry={() => void query.refetch()}
        />
      ) : query.data.length === 0 ? (
        <EmptyState
          icon={BrainIcon}
          title="Nothing remembered yet"
          description={
            enabled
              ? 'Facts from your journal show up here the day after you write them.'
              : 'Memory is off.'
          }
        />
      ) : (
        <>
          {categories.map(([category, title]) => (
            <MemoryGroup
              key={category}
              title={title}
              memories={query.data.filter((m) => m.status === 'active' && m.category === category)}
            />
          ))}
          <MemoryGroup
            title="In the past"
            memories={query.data.filter((m) => m.status === 'resolved')}
          />
        </>
      )}
      <ClearButton />
    </SubScreen>
  );
}

/** Always there: forgotten facts aren't listed, and this is what deletes them. */
function ClearButton() {
  const queryClient = useQueryClient();
  const clear = useMutation({
    mutationFn: memoriesApi.clear,
    onSuccess: async () => {
      await queryClient.invalidateQueries(memoriesQuery);
      toast.success('Memory cleared.');
    },
    onError: (err) => toast.error(messageFor(err)),
  });
  const confirmClear = async () => {
    const ok = await confirm({
      title: 'Clear all memory?',
      body: 'This permanently deletes everything the AI remembers about you, including the hidden notes of facts you told it to forget. Those could be saved again if you write about them. Your entries don’t change.',
      action: 'Clear memory',
      destructive: true,
    });
    if (ok) clear.mutate();
  };
  return (
    <Button
      variant="ghost"
      className="self-center text-danger"
      loading={clear.isPending}
      onClick={() => void confirmClear()}
    >
      Clear all memory
    </Button>
  );
}

function MemoryGroup({ title, memories }: { title: string; memories: Memory[] }) {
  if (memories.length === 0) return null;
  return (
    <Card>
      <h2 className="eyebrow">{title}</h2>
      <ul className="flex flex-col divide-y divide-line">
        {memories.map((memory) => (
          <MemoryItem key={memory.id} memory={memory} />
        ))}
      </ul>
    </Card>
  );
}

function MemoryItem({ memory }: { memory: Memory }) {
  const queryClient = useQueryClient();
  // Only while it's being edited.
  const [draft, setDraft] = useState<string | null>(null);
  const options = {
    onSuccess: () => queryClient.invalidateQueries(memoriesQuery),
    onError: (err: unknown) => toast.error(messageFor(err)),
  };
  const update = useMutation({
    mutationFn: (patch: MemoryPatch) => memoriesApi.update(memory.id, patch),
    ...options,
  });
  const remove = useMutation({ mutationFn: () => memoriesApi.remove(memory.id), ...options });
  const busy = update.isPending || remove.isPending;

  const confirmRemove = async () => {
    const ok = await confirm({
      title: 'Forget this?',
      body: `“${memory.text}” won’t be used in questions again. A hidden copy is kept and shown to the AI only so it doesn’t save it again; “Clear all memory” deletes that too. Your entries don’t change.`,
      action: 'Forget',
      destructive: true,
    });
    if (ok) remove.mutate();
  };

  if (draft !== null) {
    const text = draft.trim();
    return (
      <li className="py-3">
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update.mutate({ text }, { onSuccess: () => setDraft(null) });
          }}
        >
          <TextArea
            ref={focusEnd}
            aria-label="Memory"
            className="min-h-20"
            maxLength={300}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" disabled={busy} onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={update.isPending} disabled={!text}>
              Save
            </Button>
          </div>
        </form>
      </li>
    );
  }

  const active = memory.status === 'active';
  return (
    <li className="flex flex-col gap-1 py-3">
      <p className="break-words">{memory.text}</p>
      <div className="flex items-center gap-1">
        <span className="mr-auto text-sm text-ink-3">
          {formatDay(memory.lastMentionedOn, { month: 'short', day: 'numeric', year: 'numeric' })}
        </span>
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => update.mutate({ status: active ? 'resolved' : 'active' })}
        >
          {active ? 'It’s over' : 'Still current'}
        </Button>
        <IconButton
          icon={PencilIcon}
          label="Edit"
          disabled={busy}
          onClick={() => setDraft(memory.text)}
        />
        <IconButton
          icon={Trash2Icon}
          label="Forget"
          disabled={busy}
          onClick={() => void confirmRemove()}
        />
      </div>
    </li>
  );
}
