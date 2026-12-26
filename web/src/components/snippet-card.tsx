import { PencilIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';

import { IconButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { confirm } from '@/components/ui/confirm';
import type { Snippet } from '@/lib/db';
import { useSettings } from '@/lib/settings';
import { snippetsRepo } from '@/lib/snippets';
import { formatTime } from '@/lib/time';
import { cn } from '@/lib/utils';

type SnippetCardProps = {
  snippet: Snippet;
  /** Dims the card while its text is loaded in the composer. */
  editing?: boolean;
  /** With this set, the card can be edited and deleted. */
  onEdit?: () => void;
  onDeleted?: () => void;
};

export function SnippetCard({ snippet, editing = false, onEdit, onDeleted }: SnippetCardProps) {
  const { timeFormat } = useSettings();
  const { capturedAt, clientId, text } = snippet;

  const remove = async () => {
    const ok = await confirm({
      title: 'Delete snippet?',
      body: 'This snippet will be removed from your journal.',
      action: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    try {
      await snippetsRepo.remove(clientId);
      onDeleted?.();
    } catch {
      toast.error('Couldn’t delete the snippet. Try again.');
    }
  };

  return (
    <Card className={cn('gap-1', editing && 'opacity-50')}>
      <div className="flex min-h-5 items-center justify-between">
        <time dateTime={capturedAt.toISOString()} className="text-sm text-ink-3">
          {formatTime(capturedAt.getHours(), capturedAt.getMinutes(), timeFormat)}
        </time>
        {onEdit && (
          <div className="-my-3 -mr-3 flex">
            <IconButton icon={PencilIcon} label="Edit snippet" onClick={onEdit} />
            <IconButton icon={Trash2Icon} label="Delete snippet" onClick={() => void remove()} />
          </div>
        )}
      </div>
      <p className="wrap-anywhere whitespace-pre-wrap">{text}</p>
    </Card>
  );
}
