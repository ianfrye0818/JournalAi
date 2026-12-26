import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { ChevronLeftIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { AiProgress, progressCopy } from '@/components/day/ai-progress';
import { QuestionCard } from '@/components/day/question-card';
import { ErrorNote, RetryCard } from '@/components/day/retry-card';
import { SubScreen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { useLocalDate } from '@/hooks/use-local-date';
import type { AnswerPayload } from '@/lib/api/types';
import { dayLink, isPending, nextInterviewAction, roundToAnswer } from '@/lib/days/flow';
import {
  aiMutationKeys,
  useAnswerQuestion,
  useDay,
  useStartInterviewRound,
} from '@/lib/days/queries';
import { cn } from '@/lib/utils';

export const Route = createFileRoute('/_app/day/$date/interview')({ component: Interview });

/**
 * Step 2: the AI's follow-up questions, one card at a time. When a round is done it asks for the
 * next one; when there's nothing left to ask it moves on to the draft.
 */
function Interview() {
  const { date } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isToday = useLocalDate() === date;
  const day = useDay(date);
  const startRound = useStartInterviewRound(date);
  const answer = useAnswerQuestion(date);
  // Null follows the first unanswered question; a number pins one (after tapping Back).
  const [pinned, setPinned] = useState<number | null>(null);
  // The round we last asked the AI to follow, so a re-render can't ask twice.
  const requestedAfter = useRef<number | null>(null);

  const data = day.data;
  const pastInterview = data?.status === 'drafted' || data?.status === 'finalized';
  const action = data ? (pastInterview ? 'draft' : nextInterviewAction(data)) : null;
  const round = data ? roundToAnswer(data) : [];
  // A pin from another round can be out of range; fall back to the first pending question.
  const index =
    pinned !== null && pinned < round.length ? pinned : Math.max(round.findIndex(isPending), 0);
  const question = round[index];

  const toDraft = () => void navigate({ ...dayLink(date, 'draft'), replace: true });
  const fetchRound = () =>
    startRound.mutate(undefined, {
      onSuccess: (res) => {
        if (res.readyToDraft && res.questions.length === 0) toDraft();
      },
    });

  useEffect(() => {
    if (action === 'draft') toDraft();
    if (action !== 'fetch-round' || !data || day.isFetching) return;
    if (requestedAfter.current === data.interviewRound) return;
    requestedAfter.current = data.interviewRound;
    // Left and came back while a round was still being written: its result lands in the cache.
    if (queryClient.isMutating({ mutationKey: aiMutationKeys.interview(date) }) > 0) return;
    fetchRound();
    // The callbacks are new every render; the round number is what matters.
  }, [action, data?.interviewRound, day.isFetching]);

  const reply = (body: AnswerPayload) =>
    answer.mutate(
      { id: question.id, body },
      {
        onSuccess: () => {
          // Go to the next unanswered question after this one, or let the round finish.
          const next = round.findIndex((q, i) => i > index && isPending(q));
          setPinned(next === -1 ? null : next);
        },
      },
    );

  let body;
  if (day.isPending) {
    body = <AiProgress messages={progressCopy.open} lines={3} />;
  } else if (day.isError && !data) {
    body = (
      <RetryCard
        error={day.error}
        title="Couldn’t load this day"
        onRetry={() => void day.refetch()}
      />
    );
  } else if (startRound.isError && action === 'fetch-round') {
    body = (
      <RetryCard error={startRound.error} title="Couldn’t get questions" onRetry={fetchRound} />
    );
  } else if (action !== 'answer' || !question) {
    const followUp = (data?.interviewRound ?? 0) > 0;
    body = (
      <AiProgress
        key={String(followUp)}
        messages={followUp ? progressCopy.followUp : progressCopy.interview}
      />
    );
  } else {
    body = (
      <>
        <div className="flex items-center justify-between">
          <p className="eyebrow">
            {question.round > 1 && 'Follow-up · '}
            {index + 1} of {round.length}
          </p>
          <div aria-hidden className="flex items-center gap-1.5">
            {round.map((q, i) => (
              <span
                key={q.id}
                className={cn(
                  'h-2 rounded-full transition-all',
                  i === index ? 'w-5 bg-accent' : 'w-2',
                  i !== index && (isPending(q) ? 'bg-selected' : 'bg-ink-3'),
                )}
              />
            ))}
          </div>
        </div>
        <QuestionCard
          key={question.id}
          question={question}
          busy={answer.isPending}
          onReply={reply}
        />
        <ErrorNote error={answer.error} />
        <div className="flex justify-between">
          {index > 0 && (
            <Button
              variant="ghost"
              icon={ChevronLeftIcon}
              disabled={answer.isPending}
              onClick={() => setPinned(index - 1)}
            >
              Back
            </Button>
          )}
          <Button
            variant="ghost"
            className="ml-auto"
            disabled={answer.isPending}
            onClick={toDraft}
          >
            Skip to draft
          </Button>
        </div>
      </>
    );
  }

  return (
    <SubScreen
      title="A few questions"
      back={isToday ? '/' : '/days'}
      backLabel={isToday ? 'Today' : 'Days'}
    >
      {body}
    </SubScreen>
  );
}
