import {
  CloudAlertIcon,
  CloudCheckIcon,
  CloudOffIcon,
  CloudUploadIcon,
  RefreshCwIcon,
} from 'lucide-react';

import { usePendingPhotoCount } from '@/lib/photos';
import { usePendingSnippetCount, useSyncState } from '@/lib/sync';
import type { SyncPhase } from '@/lib/sync/engine';
import { cn } from '@/lib/utils';

function describe(phase: SyncPhase, pending: number) {
  const waiting = pending > 0 ? `${pending} waiting` : '';
  const join = (label: string) => [label, waiting].filter(Boolean).join(' · ');
  switch (phase) {
    case 'syncing':
      return { icon: RefreshCwIcon, label: 'Syncing…' };
    case 'offline':
      return { icon: CloudOffIcon, label: join('Offline') };
    case 'error':
      return { icon: CloudAlertIcon, label: join('Sync paused') };
    case 'idle':
      return waiting
        ? { icon: CloudUploadIcon, label: waiting }
        : { icon: CloudCheckIcon, label: 'Synced' };
  }
}

/** Compact sync indicator for the Today header. */
export function SyncStatus() {
  const { phase } = useSyncState();
  const { icon: Icon, label } = describe(phase, usePendingSnippetCount() + usePendingPhotoCount());
  return (
    <p
      className={cn(
        'flex items-center gap-1 text-sm whitespace-nowrap',
        phase === 'error' ? 'text-danger' : 'text-ink-3',
      )}
    >
      <Icon aria-hidden className="size-4" />
      {label}
    </p>
  );
}
