import { useEffect, useState } from 'react';

import { Card, Skeleton } from '@/components/ui/card';

const STEP_MS = 3_000;

export const progressCopy = {
  open: ['Opening your day…'],
  interview: ['Reading through your day…', 'Looking for the gaps…', 'Thinking of a few questions…'],
  followUp: ['Taking that in…', 'Seeing if anything is missing…', 'Almost there…'],
  draft: [
    'Gathering your snippets…',
    'Finding the thread of the day…',
    'Writing it in your voice…',
    'Polishing the last lines…',
  ],
  rewrite: ['Reading your notes…', 'Rewriting the entry…', 'Polishing the last lines…'],
} as const;

type AiProgressProps = {
  /** Shown in order, a few seconds each; the last one stays up. */
  messages: readonly string[];
  /** Placeholder lines under the copy, shaped like what's coming. */
  lines?: number;
};

/** Friendly copy for AI calls, which take several seconds. */
export function AiProgress({ messages, lines = 4 }: AiProgressProps) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setStep((i) => i + 1), STEP_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <Card className="gap-3">
      <p role="status" className="font-semibold text-ink-2">
        {messages[Math.min(step, messages.length - 1)]}
      </p>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={i === lines - 1 ? 'w-3/5' : undefined} />
      ))}
    </Card>
  );
}
