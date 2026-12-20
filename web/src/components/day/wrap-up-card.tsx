import { useNavigate } from '@tanstack/react-router';
import { BookOpenIcon, MoonStarIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { DayStatus } from '@/lib/api/types';
import { dayLink, stepForStatus } from '@/lib/days/flow';
import { useDay } from '@/lib/days/queries';
import { useSettings } from '@/lib/settings';
import { cn } from '@/lib/utils';

/** From this hour until the rollover, wrapping up is the main action on Today. */
const EVENING_HOUR = 17;

const copy: Record<DayStatus, { title: string; body: string; action: string }> = {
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
    body: 'Read it over, make it yours, and finalize the day.',
    action: 'Review draft',
  },
  finalized: {
    title: 'Today is written',
    body: 'Your entry is finalized. Snippets you add now will not be in it unless you reopen it.',
    action: 'Read entry',
  },
};

/**
 * Today's call to action for the end-of-day flow. Opens the step the day's status says it's on,
 * so a flow left halfway resumes where it stopped. Offline (no status), it starts at Review.
 */
export function WrapUpCard({ date }: { date: string }) {
  const navigate = useNavigate();
  const { data } = useDay(date);
  const { rolloverHour } = useSettings();
  const status = data?.status ?? 'open';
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
        variant={prominent && status !== 'finalized' ? 'primary' : 'secondary'}
        icon={status === 'finalized' ? BookOpenIcon : MoonStarIcon}
        onClick={() => void navigate(dayLink(date, stepForStatus(status)))}
      >
        {action}
      </Button>
    </Card>
  );
}
