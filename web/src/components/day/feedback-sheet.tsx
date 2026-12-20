import { Dialog } from '@base-ui/react/dialog';
import { SparklesIcon } from 'lucide-react';
import { useState } from 'react';

import { AiProgress, progressCopy } from '@/components/day/ai-progress';
import { ErrorNote } from '@/components/day/retry-card';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { TextArea } from '@/components/ui/field';
import type { Entry } from '@/lib/api/types';
import { useDraftEntry } from '@/lib/days/queries';

const suggestions = ['Shorter', 'More detail', 'Less formal', 'More reflective', 'Fewer headings'];

type FeedbackSheetProps = { date: string; entry: Entry; open: boolean; onClose: () => void };

/**
 * Sheet over the draft: tell the AI how the entry should change. It stays open while the rewrite
 * runs so a failure can be retried without retyping.
 */
export function FeedbackSheet({ date, entry, open, onClose }: FeedbackSheetProps) {
  const draft = useDraftEntry(date);
  const [feedback, setFeedback] = useState('');

  const rewrite = () =>
    draft.mutate(feedback.trim() || undefined, {
      onSuccess: () => {
        setFeedback('');
        onClose();
      },
    });

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && !draft.isPending && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed inset-x-0 bottom-[var(--keyboard)] z-50 mx-auto flex max-h-[85dvh] max-w-2xl flex-col gap-4 overflow-y-auto rounded-t-3xl bg-surface p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] transition data-ending-style:translate-y-full data-starting-style:translate-y-full">
          <Dialog.Title className="text-lg font-semibold">Regenerate with feedback</Dialog.Title>
          {draft.isPending ? (
            <AiProgress messages={progressCopy.rewrite} lines={3} />
          ) : (
            <>
              <Dialog.Description className="text-ink-2">
                What should be different? The AI keeps your snippets and answers and rewrites from
                the current entry.
              </Dialog.Description>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <Chip
                    key={s}
                    label={s}
                    onClick={() =>
                      setFeedback((current) =>
                        current.trim() ? `${current.trim()}, ${s.toLowerCase()}` : s,
                      )
                    }
                  />
                ))}
              </div>
              <TextArea
                aria-label="Feedback for the rewrite"
                placeholder="e.g. less about work, more about the walk"
                maxLength={2000}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
              />
              {entry.body !== entry.aiDraft && (
                <p className="text-sm text-ink-3">
                  The new draft replaces your edits. They’re sent along so the AI can build on them.
                </p>
              )}
              <ErrorNote error={draft.error} />
            </>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" disabled={draft.isPending} onClick={onClose}>
              Cancel
            </Button>
            <Button icon={SparklesIcon} loading={draft.isPending} onClick={rewrite}>
              {draft.isError ? 'Try again' : 'Rewrite'}
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
