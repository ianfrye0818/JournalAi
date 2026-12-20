import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState, type SubmitEvent } from 'react';
import { toast } from 'sonner';

import { SubScreen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { useAuth } from '@/lib/auth';
import { useSettings } from '@/lib/settings';
import { formatTime } from '@/lib/time';
import { messageFor } from '@/lib/utils';

export const Route = createFileRoute('/_app/settings/day')({ component: DaySettings });

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

function DaySettings() {
  const navigate = useNavigate();
  const { user, updateProfile } = useAuth();
  const { rolloverHour, timeFormat } = useSettings();
  const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
  // Null until changed, so the form follows the profile if it loads late.
  const [hour, setHour] = useState<number | null>(null);
  const [zone, setZone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const timezone = zone ?? user?.timezone ?? device;
  const zones = [...new Set([device, timezone, 'UTC', ...Intl.supportedValuesOf('timeZone')])];

  const save = async (event: SubmitEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await updateProfile({ dayRolloverHour: hour ?? rolloverHour, timezone });
      toast.success('Saved.');
      await navigate({ to: '/settings' });
    } catch (err) {
      toast.error(messageFor(err));
      setBusy(false);
    }
  };

  return (
    <SubScreen title="Journal day" back="/settings" backLabel="Settings">
      <form className="flex flex-col gap-4" onSubmit={(e) => void save(e)}>
        <Select
          label="New day starts at"
          hint="Snippets before this hour belong to the previous day. Existing snippets keep theirs."
          value={hour ?? rolloverHour}
          onChange={(e) => setHour(Number(e.target.value))}
        >
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {formatTime(h, 0, timeFormat)}
            </option>
          ))}
        </Select>
        <Select
          label="Timezone"
          hint="Used for the evening reminder and the monthly recap."
          value={timezone}
          onChange={(e) => setZone(e.target.value)}
        >
          {zones.map((z) => (
            <option key={z} value={z}>
              {z.replaceAll('_', ' ')}
              {z === device ? ' (this device)' : ''}
            </option>
          ))}
        </Select>
        <Button type="submit" size="lg" loading={busy}>
          Save
        </Button>
      </form>
    </SubScreen>
  );
}
