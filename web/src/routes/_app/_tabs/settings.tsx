import { Switch } from '@base-ui/react/switch';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { ChevronRightIcon, LogOutIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';

import { InvitesSection } from '@/components/invites-section';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { confirm } from '@/components/ui/confirm';
import { TextField } from '@/components/ui/field';
import { useLocalDate } from '@/hooks/use-local-date';
import { memoriesQuery } from '@/lib/api/memories';
import { useAuth } from '@/lib/auth';
import { filenameFor, filenameTemplateError } from '@/lib/export/markdown';
import { plural } from '@/lib/format';
import { usePendingPhotoCount } from '@/lib/photos';
import { updateSettings, useSettings } from '@/lib/settings';
import { styleProfileQuery } from '@/lib/style-profile';
import { usePendingSnippetCount } from '@/lib/sync';
import { formatStoredTime, formatTime } from '@/lib/time';
import { messageFor } from '@/lib/utils';
import { shortPlace } from '@/lib/weather';

export const Route = createFileRoute('/_app/_tabs/settings')({ component: Settings });

function Settings() {
  const { user, signOut, deleteAccount, updateProfile } = useAuth();
  const { rolloverHour, timeFormat, includeSnippets } = useSettings();
  const snippets = usePendingSnippetCount();
  const photos = usePendingPhotoCount();
  const pending = snippets + photos;
  const style = useQuery(styleProfileQuery);
  const memories = useQuery(memoriesQuery);
  const [busy, setBusy] = useState<'sign-out' | 'delete' | null>(null);

  const confirmSignOut = async () => {
    const ok =
      pending === 0 ||
      (await confirm({
        title: photos
          ? `${plural(pending, 'item hasn’t', 'items haven’t')} synced yet`
          : `${plural(pending, 'snippet hasn’t', 'snippets haven’t')} synced yet`,
        body: 'We’ll try to upload them first. If that fails, they stay on this device until you sign back in to this account.',
        action: 'Sign out',
        destructive: true,
      }));
    if (!ok) return;
    setBusy('sign-out');
    await signOut();
  };

  const confirmDelete = async () => {
    const ok = await confirm({
      title: 'Permanently delete account?',
      body: 'This removes all journal data from the server and this device, photos and unsynced snippets included. Files you exported are not affected. This cannot be undone.',
      action: 'Delete account',
      destructive: true,
    });
    if (!ok) return;
    setBusy('delete');
    try {
      await deleteAccount();
    } catch (err) {
      toast.error(`Couldn’t delete the account. ${messageFor(err)}`);
      setBusy(null);
    }
  };

  return (
    <Screen title="Settings">
      <Section title="Account">
        <Row label="Signed in as">
          <span className="truncate text-ink-2">{user?.email ?? '…'}</span>
        </Row>
        <Button
          variant="secondary"
          icon={LogOutIcon}
          className="my-2 self-start"
          loading={busy === 'sign-out'}
          onClick={() => void confirmSignOut()}
        >
          Sign out
        </Button>
      </Section>

      <Section title="Journal">
        <LinkRow
          to="/settings/day"
          label="New day starts at"
          value={formatTime(rolloverHour, 0, timeFormat)}
        />
        <LinkRow
          to="/settings/style"
          label="Writing style"
          value={
            style.isPending
              ? '…'
              : style.isError
                ? 'Unavailable'
                : style.data?.samples || style.data?.notes
                  ? 'Personalized'
                  : 'Not set'
          }
        />
        <LinkRow
          to="/settings/memory"
          label="Memory"
          value={
            memories.isPending
              ? '…'
              : memories.isError
                ? 'Unavailable'
                : plural(memories.data.length, 'fact')
          }
        />
        <LinkRow
          to="/settings/extras"
          label="Quote and weather"
          value={!user ? '…' : user.weatherLocation ? shortPlace(user.weatherLocation.name) : 'No location'}
        />
        <LinkRow
          to="/settings/reminder"
          label="Evening reminder"
          value={
            !user ? '…' : user.reminderTime ? formatStoredTime(user.reminderTime, timeFormat) : 'Off'
          }
        />
        <ToggleRow
          label="Monthly recap email"
          hint="On the 1st, an AI summary of last month’s journal is emailed to you"
          checked={user?.monthlyRecap ?? false}
          disabled={!user}
          onChange={(monthlyRecap) =>
            void updateProfile({ monthlyRecap }).catch((err) => toast.error(messageFor(err)))
          }
        />
        <ToggleRow
          label="24-hour clock"
          checked={timeFormat === '24h'}
          onChange={(on) => updateSettings({ timeFormat: on ? '24h' : '12h' })}
        />
      </Section>

      <Section title="Obsidian export">
        <p className="py-2 text-sm text-ink-2">
          Use Export on a finalized day, or export a whole month from Days, to get markdown files for
          your vault.
        </p>
        <ToggleRow
          label="Include snippets"
          hint="Add the day’s snippets under the entry"
          checked={includeSnippets}
          onChange={(on) => updateSettings({ includeSnippets: on })}
        />
        <div className="py-3">
          <FilenameField />
        </div>
      </Section>

      <InvitesSection />

      <Button
        variant="ghost"
        className="self-center text-danger"
        loading={busy === 'delete'}
        onClick={() => void confirmDelete()}
      >
        Delete account
      </Button>
    </Screen>
  );
}

function FilenameField() {
  const { filenameTemplate } = useSettings();
  const today = useLocalDate();
  // Only while the field is being edited; otherwise it shows the saved template.
  const [draft, setDraft] = useState<string | null>(null);
  const template = draft ?? filenameTemplate;
  const error = filenameTemplateError(template);
  return (
    <TextField
      label="File name"
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      maxLength={100}
      value={template}
      onChange={(e) => setDraft(e.target.value)}
      // Leaving the field with an unusable name goes back to the saved one.
      onBlur={() => {
        if (!error) updateSettings({ filenameTemplate: template.trim() });
        setDraft(null);
      }}
      error={error}
      hint={`Uses YYYY, MM, DD. Today’s note: ${filenameFor(template, today)}`}
    />
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="gap-0 pb-2">
      <h2 className="eyebrow mb-1">{title}</h2>
      <div className="flex flex-col divide-y divide-line">{children}</div>
    </Card>
  );
}

const row = 'flex min-h-13 items-center justify-between gap-4 py-2';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={row}>
      <span className="shrink-0">{label}</span>
      {children}
    </div>
  );
}

type LinkRowProps = {
  to:
    | '/settings/day'
    | '/settings/style'
    | '/settings/memory'
    | '/settings/extras'
    | '/settings/reminder';
  label: string;
  value: string;
};

function LinkRow({ to, label, value }: LinkRowProps) {
  return (
    <Link to={to} className={row}>
      <span>{label}</span>
      <span className="flex items-center gap-1 text-accent">
        {value}
        <ChevronRightIcon aria-hidden className="size-4 text-ink-3" />
      </span>
    </Link>
  );
}

type ToggleRowProps = {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
};

function ToggleRow({ label, hint, checked, disabled, onChange }: ToggleRowProps) {
  return (
    <label className={row}>
      <span>
        {label}
        {hint && <span className="block text-sm text-ink-3">{hint}</span>}
      </span>
      <Switch.Root
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        className="flex h-7 w-12 shrink-0 rounded-full bg-selected p-0.5 transition-colors data-checked:bg-accent data-disabled:opacity-50"
      >
        <Switch.Thumb className="size-6 rounded-full bg-surface shadow-sm transition-transform data-checked:translate-x-5" />
      </Switch.Root>
    </label>
  );
}
