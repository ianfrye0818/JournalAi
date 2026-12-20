import { PencilIcon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { focusEnd, TextArea } from '@/components/ui/field';
import type { AnswerPayload, Question } from '@/lib/api/types';

type QuestionCardProps = {
  question: Question;
  /** Saving this question's reply. */
  busy: boolean;
  onReply: (body: AnswerPayload) => void;
};

/**
 * One interview question: tap a suggested answer, write your own, or skip. Key it by question id
 * so its local state resets per question.
 */
export function QuestionCard({ question, busy, onReply }: QuestionCardProps) {
  const { options, answer: previous } = question;
  // Coming back to an answered question shows what was sent.
  const previousIsOption = previous !== null && options.includes(previous);
  const [selected, setSelected] = useState(previousIsOption ? previous : null);
  // With nothing to tap, the text box is the only way to answer.
  const [writing, setWriting] = useState(
    options.length === 0 || (previous !== null && !previousIsOption),
  );
  const [custom, setCustom] = useState(previousIsOption ? '' : (previous ?? ''));
  const answer = writing ? custom.trim() : selected;

  return (
    <Card className="gap-4 p-6">
      <h2 className="prose-entry">{question.text}</h2>
      {question.rationale && <p className="text-sm text-ink-3">{question.rationale}</p>}

      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <Chip
            key={option}
            label={option}
            selected={!writing && selected === option}
            disabled={busy}
            onClick={() => {
              setWriting(false);
              setSelected((current) => (current === option ? null : option));
            }}
          />
        ))}
        {!writing && (
          <Chip label="Write my own" icon={PencilIcon} disabled={busy} onClick={() => setWriting(true)} />
        )}
      </div>

      {writing && (
        <TextArea
          ref={focusEnd}
          aria-label="Your answer"
          placeholder="In your own words…"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          disabled={busy}
        />
      )}

      <div className="flex justify-between">
        <Button variant="ghost" disabled={busy} onClick={() => onReply({ skipped: true })}>
          Skip
        </Button>
        <Button loading={busy} disabled={!answer} onClick={() => answer && onReply({ answer })}>
          Next
        </Button>
      </div>
    </Card>
  );
}
