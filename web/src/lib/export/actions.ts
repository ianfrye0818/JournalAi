import { toast } from 'sonner';

import type { DayView, Entry } from '@/lib/api/types';
import { addDays } from '@/lib/dates';
import { db } from '@/lib/db';
import { filenameFor, renderMarkdown, type ExportDay, type ExportPhoto } from '@/lib/export/markdown';
import { buildZip, zipName } from '@/lib/export/zip';
import { plural } from '@/lib/format';
import { shiftMonth } from '@/lib/history/calendar';
import { refreshHistory } from '@/lib/history/queries';
import { photosRepo } from '@/lib/photos';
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

/** The day's photos, and how many couldn't be had (not on this device, and no download). */
async function photosFor(date: string) {
  const photos: ExportPhoto[] = [];
  let missing = 0;
  for (const [i, { id }] of (await photosRepo.listByDate(date)).entries()) {
    try {
      photos.push({ name: `${date}-${i + 1}.jpg`, bytes: await photosRepo.file(id) });
    } catch {
      missing += 1;
    }
  }
  return { photos, missing };
}

const warnMissing = (missing: number) => {
  if (missing > 0) toast(`${plural(missing, 'photo')} couldn’t be downloaded and ${missing === 1 ? 'was' : 'were'} left out.`);
};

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
    const { photos, missing } = await photosFor(date);
    const day = { ...(await toExportDay(date, entry, serverDay)), photos };
    const name = filenameFor(filenameTemplate, date);
    if (photos.length > 0) {
      const bytes = await buildZip([day], { filenameTemplate, includeSnippets });
      await deliver(new File([bytes], name.replace(/\.md$/i, '.zip'), { type: 'application/zip' }));
    } else {
      const text = renderMarkdown(day, { includeSnippets });
      await deliver(new File([text], name, { type: 'text/markdown' }));
    }
    warnMissing(missing);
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
    let missing = 0;
    for (const entry of await db.entries.where('localDate').between(from, to, true, true).toArray()) {
      const day = await db.days.get(entry.localDate);
      if (day?.status !== 'finalized') continue;
      const found = await photosFor(entry.localDate);
      missing += found.missing;
      days.push({ ...(await toExportDay(entry.localDate, entry)), photos: found.photos });
    }
    if (days.length === 0) {
      toast('No days in this month are finalized yet.');
      return;
    }
    const bytes = await buildZip(days, getSettings());
    await deliver(new File([bytes], zipName(from, to), { type: 'application/zip' }));
    warnMissing(missing);
  } catch (err) {
    console.warn('Export failed', err);
    toast.error('Couldn’t export this month. Try again.');
  }
}
