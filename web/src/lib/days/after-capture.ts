import type { QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { confirm } from '@/components/ui/confirm';
import { daysApi } from '@/lib/api/days';
import type { DayView } from '@/lib/api/types';
import { dayKeys } from '@/lib/days/queries';
import { db } from '@/lib/db';
import { historyCache } from '@/lib/history/cache';
import { syncEngine } from '@/lib/sync';
import { messageFor } from '@/lib/utils';

/**
 * Offers to reopen a finalized day after a snippet was added to it. Called only once the snippet
 * is saved, so a failure here must never imply it was lost. Resolves true if the day was reopened.
 */
export async function afterCapture(client: QueryClient, date: string): Promise<boolean> {
  const status =
    client.getQueryData<DayView>(dayKeys.detail(date))?.status ??
    (await db.days.get(date).catch(() => undefined))?.status;
  if (status !== 'finalized') return false;

  const reopen = await confirm({
    title: 'Snippet saved. This day is finalized.',
    body: 'Reopen it to update your entry with this moment. Your existing entry will be preserved; you can edit or regenerate it.',
    action: 'Reopen day',
    cancel: 'Keep finalized',
  });
  if (!reopen) return false;

  try {
    if (!(await syncEngine.flush())) throw new Error('Check your connection and try again.');
    const day = await daysApi.reopen(date);
    client.setQueryData(dayKeys.detail(date), day);
    await historyCache.saveDay(day).catch(() => {});
    void client.invalidateQueries({ queryKey: dayKeys.list() });
    return true;
  } catch (error) {
    toast.error(`Snippet saved, but the day couldn’t be reopened. ${messageFor(error)}`);
    return false;
  }
}
