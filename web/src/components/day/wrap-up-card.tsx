import { useNavigate } from '@tanstack/react-router';
import { BellIcon, BookOpenIcon, LockOpenIcon, MoonStarIcon } from 'lucide-react';

import { ErrorNote } from '@/components/day/retry-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { DayStatus } from '@/lib/api/types';
import { useAuth } from '@/lib/auth';
import { dayLink, stepForStatus } from '@/lib/days/flow';
import { useDay, useDayStatus, useReopenDay } from '@/lib/days/queries';
import { plural } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { useSnippetsByDate } from '@/lib/snippets';
import { cn } from '@/lib/utils';

/** From this hour until the rollover, wrapping up is the main action on Today. */
const EVENING_HOUR = 17;

const copy: Record<Exclude<DayStatus, 'finalized'>, { title: string; body: string; action: string }> = {
  open: {
    title: 'Wrap up today',
    body: 'A few quick questions, then an entry written in your voice.',
    action: 'Wrap up today',
  },
  interviewing: {
    title: 'Pick up where you left off',
    body: 'There are still a few questions about today.',
    action: 'Continue',
  },
  drafted: {
    title: 'Your entry is drafted',
    body: 'Read it over, make it yours, and finalize the day. Regenerate it to work in newer snippets.',
    action: 'Review draft',
  },
};

/**
 * Today's call to action for the end-of-day flow. Opens the step the day's status says it's on,
 * so a flow left halfway resumes where it stopped. A finalized day gets `DayWrittenCard` instead.
 */
export function WrapUpCard({ date }: { date: string }) {
  const navigate = useNavigate();
  const { rolloverHour } = useSettings();
  const { user } = useAuth();
  const known = useDayStatus(date) ?? 'open';
  const status = known === 'finalized' ? 'drafted' : known;
  const { title, body, action } = copy[status];
  const hour = new Date().getHours();
  const evening = hour >= EVENING_HOUR || hour < rolloverHour;
  // Before evening an untouched day keeps the card quiet; once started, it stays prominent.
  const prominent = status !== 'open' || evening;

  return (
    <Card className={prominent ? undefined : 'border-transparent bg-element'}>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-sm text-ink-2">{body}</p>
      <Button
        className={cn('mt-1 self-start', !prominent && 'bg-selected')}
        variant={prominent ? 'primary' : 'secondary'}
        icon={MoonStarIcon}
        onClick={() => void navigate(dayLink(date, stepForStatus(status)))}
      >
        {action}
      </Button>
      {user && !user.reminderTime && (
        <Button
          className="-ml-2 self-start"
          variant="ghost"
          icon={BellIcon}
          onClick={() => void navigate({ to: '/settings/reminder' })}
        >
          Remind me in the evening
        </Button>
      )}
    </Card>
  );
}

/** Takes the place of Today's snippets and composer once the day is finalized. */
export function DayWrittenCard({ date }: { date: string }) {
  const navigate = useNavigate();
  const { data } = useDay(date);
  const snippets = useSnippetsByDate(date);
  const reopen = useReopenDay(date);
  // Captured on a device that didn't know the day was finalized yet.
  const finalizedAt = data?.finalizedAt ? new Date(data.finalizedAt) : null;
  const late = finalizedAt ? (snippets?.filter((s) => s.capturedAt > finalizedAt).length ?? 0) : 0;

  return (
    <Card>
      <h2 className="text-lg font-semibold">Today is written</h2>
      <p className="text-sm text-ink-2">Your day is wrapped up. Reopen it to add more snippets.</p>
      {late > 0 && (
        <p role="status" className="text-sm font-semibold">
          {plural(late, 'snippet')} came in after you finalized. Reopen the day and regenerate the
          entry to include {late === 1 ? 'it' : 'them'}.
        </p>
      )}
      <div className="mt-1 flex flex-wrap gap-2">
        <Button icon={BookOpenIcon} onClick={() => void navigate(dayLink(date, 'draft'))}>
          Read entry
        </Button>
        <Button
          variant="secondary"
          icon={LockOpenIcon}
          loading={reopen.isPending}
          onClick={() => reopen.mutate()}
        >
          Reopen day
        </Button>
      </div>
      <ErrorNote error={reopen.error} />
    </Card>
  );
}
