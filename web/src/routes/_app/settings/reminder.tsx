import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState, type SubmitEvent } from 'react';
import { toast } from 'sonner';

import { SubScreen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { useAuth } from '@/lib/auth';
import { enablePush, hasPush, pushSupport } from '@/lib/push';
import { useSettings } from '@/lib/settings';
import { formatStoredTime } from '@/lib/time';
import { messageFor } from '@/lib/utils';

export const Route = createFileRoute('/_app/settings/reminder')({ component: ReminderSettings });

const cantRemind = {
  unsupported: 'This browser can’t show notifications.',
  'needs-install':
    'On an iPhone or iPad, add JournalAI to your Home Screen first: tap Share, then “Add to Home Screen”, and open it from there.',
  blocked: 'Notifications are blocked. Allow them for JournalAI in your device or browser settings.',
};

function ReminderSettings() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, updateProfile } = useAuth();
  const { timeFormat } = useSettings();
  const [edited, setEdited] = useState<string | null>(null);
  const [busy, setBusy] = useState<'save' | 'off' | null>(null);
  const device = useQuery({ queryKey: ['push', 'device'], queryFn: hasPush, staleTime: 0 });
  const support = pushSupport();
  const time = edited ?? user?.reminderTime ?? '20:00';

  const run = async (kind: 'save' | 'off', job: () => Promise<void>, done: string) => {
    setBusy(kind);
    try {
      await job();
      void queryClient.invalidateQueries({ queryKey: ['push', 'device'] });
      toast.success(done);
      await navigate({ to: '/settings' });
    } catch (err) {
      toast.error(messageFor(err));
      setBusy(null);
    }
  };

  const save = (event: SubmitEvent) => {
    event.preventDefault();
    void run(
      'save',
      async () => {
        // First: Safari only asks for permission while the tap is still being handled.
        await enablePush();
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        await updateProfile({ reminderTime: time, timezone });
      },
      `Reminder set for ${formatStoredTime(time, timeFormat)}.`,
    );
  };

  return (
    <SubScreen title="Evening reminder" back="/settings" backLabel="Settings">
      <p className="text-ink-2">
        A nudge to wrap up your day, on every device where you turn it on. Skipped when the day is
        already finalized.
      </p>
      {support !== 'ok' ? (
        <p role="status" className="rounded-2xl bg-element p-4">
          {cantRemind[support]}
        </p>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={save}>
          {user?.reminderTime && device.data === false && (
            <p role="status" className="rounded-2xl bg-element p-4">
              Reminders are on for your account, but not on this device yet.
            </p>
          )}
          <TextField
            label="Time"
            type="time"
            required
            value={time}
            onChange={(e) => setEdited(e.target.value)}
          />
          <Button type="submit" size="lg" loading={busy === 'save'} disabled={!user || !!busy}>
            {user?.reminderTime && device.data ? 'Save time' : 'Turn on reminder'}
          </Button>
        </form>
      )}
      {user?.reminderTime && (
        <Button
          variant="secondary"
          size="lg"
          loading={busy === 'off'}
          disabled={!!busy}
          onClick={() =>
            void run('off', () => updateProfile({ reminderTime: null }), 'Reminder turned off.')
          }
        >
          Turn off
        </Button>
      )}
    </SubScreen>
  );
}
