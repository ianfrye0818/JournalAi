import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState, type SubmitEvent } from 'react';
import { toast } from 'sonner';

import { RetryCard } from '@/components/day/retry-card';
import { SubScreen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { TextArea } from '@/components/ui/field';
import { api } from '@/lib/api/client';
import { styleProfileQuery, type StyleProfile } from '@/lib/style-profile';
import { messageFor } from '@/lib/utils';

export const Route = createFileRoute('/_app/settings/style')({ component: WritingStyle });

function WritingStyle() {
  const query = useQuery(styleProfileQuery);
  return (
    <SubScreen title="Writing style" back="/settings" backLabel="Settings">
      {query.isPending ? (
        <Card>
          <Skeleton />
          <Skeleton className="h-30" />
        </Card>
      ) : query.isError ? (
        <RetryCard
          error={query.error}
          title="Couldn’t load your style"
          onRetry={() => void query.refetch()}
        />
      ) : (
        <StyleForm profile={query.data} />
      )}
    </SubScreen>
  );
}

function StyleForm({ profile }: { profile: StyleProfile | null }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [samples, setSamples] = useState(profile?.samples ?? '');
  const [notes, setNotes] = useState(profile?.notes ?? '');
  const [busy, setBusy] = useState(false);

  const save = async (event: SubmitEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api('/style-profile', { method: 'PUT', body: { samples, notes } });
      await queryClient.invalidateQueries(styleProfileQuery);
      toast.success('Saved. Your next draft will use this style.');
      await navigate({ to: '/settings' });
    } catch (err) {
      toast.error(messageFor(err));
      setBusy(false);
    }
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => void save(e)}>
      <p className="text-ink-2">
        Paste 1–3 past entries and describe how you like to write. These guide your next draft.
        Leave both empty to reset.
      </p>
      <TextArea
        label="Past entries"
        maxLength={50_000}
        className="max-h-96"
        value={samples}
        onChange={(e) => setSamples(e.target.value)}
      />
      <TextArea
        label="Style notes"
        placeholder="First person, dry humor, no emojis"
        maxLength={2000}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      <Button type="submit" size="lg" loading={busy}>
        Save style
      </Button>
    </form>
  );
}
