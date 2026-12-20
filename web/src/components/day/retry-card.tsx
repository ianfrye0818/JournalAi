import { TriangleAlertIcon } from 'lucide-react';

import { EmptyState } from '@/components/ui/card';
import { ApiError } from '@/lib/api/client';
import { messageFor } from '@/lib/utils';

type RetryCardProps = { error: unknown; title: string; onRetry: () => void };

/** What went wrong, in the server's words when it gave any, with a retry. */
export function RetryCard({ error, title, onRetry }: RetryCardProps) {
  return (
    <EmptyState
      icon={TriangleAlertIcon}
      title={title}
      description={describeError(error)}
      actionLabel="Try again"
      onAction={onRetry}
    />
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-center text-sm text-danger">
      {describeError(error)}
    </p>
  );
}

export function describeError(error: unknown): string {
  // The AI call failed upstream; the server's message is technical.
  if (error instanceof ApiError && error.status === 502) {
    return 'The writing assistant didn’t answer. It usually works on a second try.';
  }
  return messageFor(error);
}
