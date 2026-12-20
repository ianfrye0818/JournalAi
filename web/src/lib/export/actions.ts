import { toast } from 'sonner';

import type { DayView, Entry } from '@/lib/api/types';
import { addDays } from '@/lib/dates';
import { db } from '@/lib/db';
import { filenameFor, renderMarkdown, type ExportDay } from '@/lib/export/markdown';
import { buildZip, zipName } from '@/lib/export/zip';
import { shiftMonth } from '@/lib/history/calendar';
import { refreshHistory } from '@/lib/history/queries';
import { getSettings } from '@/lib/settings';
import { snippetsRepo } from '@/lib/snippets';

/** Export as files for Obsidian: the share sheet on phones, a download elsewhere. */

type EntryText = Pick<Entry, 'title' | 'body' | 'tags' | 'mood'> &
  Partial<Pick<Entry, 'inspiration' | 'weather'>>;

function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  // Give the browser time to start reading it.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function deliver(file: File) {
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (!touch || !navigator.canShare?.({ files: [file] })) return download(file);
  try {
    await navigator.share({ files: [file] });
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    if (name === 'AbortError') return; // Closed the share sheet.
    // Gathering the entries outlasted the tap, which the share sheet needs.
    if (name !== 'NotAllowedError') throw err;
    toast('Your export is ready', {
      duration: Infinity,
      closeButton: true,
      action: { label: 'Share', onClick: () => void navigator.share({ files: [file] }).catch(() => {}) },
    });
  }
}

/** One day for export. Snippets come from the device, or from the server if it has none. */
async function toExportDay(date: string, entry: EntryText, serverDay?: DayView): Promise<ExportDay> {
  const local = await snippetsRepo.listByDate(date);
  const snippets =
    local.length > 0
      ? local
      : (serverDay?.snippets ?? [])
          .filter((s) => !s.deletedAt)
          .map((s) => ({ text: s.text, capturedAt: new Date(s.capturedAt) }));
  const { title, body, tags, mood, inspiration, weather } = entry;
  return { date, title, body, tags, mood, inspiration, weather, snippets };
}

export async function exportDay(date: string, entry: EntryText, serverDay?: DayView) {
  try {
    const { filenameTemplate, includeSnippets } = getSettings();
    const text = renderMarkdown(await toExportDay(date, entry, serverDay), { includeSnippets });
    await deliver(new File([text], filenameFor(filenameTemplate, date), { type: 'text/markdown' }));
  } catch (err) {
    console.warn('Export failed', err);
    toast.error('Couldn’t export this entry. Try again.');
  }
}

/** Zips the finalized days of a `YYYY-MM` month. */
export async function exportMonth(month: string) {
  const from = `${month}-01`;
  const to = addDays(`${shiftMonth(month, 1)}-01`, -1);
  try {
    // Offline, it exports what this device already holds.
    await refreshHistory().catch((err) => console.warn('Exporting from the cache', err));
    const days: ExportDay[] = [];
    for (const entry of await db.entries.where('localDate').between(from, to, true, true).toArray()) {
      const day = await db.days.get(entry.localDate);
      if (day?.status === 'finalized') days.push(await toExportDay(entry.localDate, entry));
    }
    if (days.length === 0) {
      toast('No days in this month are finalized yet.');
      return;
    }
    const bytes = await buildZip(days, getSettings());
    await deliver(new File([bytes], zipName(from, to), { type: 'application/zip' }));
  } catch (err) {
    console.warn('Export failed', err);
    toast.error('Couldn’t export this month. Try again.');
  }
}
