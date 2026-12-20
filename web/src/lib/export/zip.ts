import { addDays } from '@/lib/dates';
import { filenameFor, PHOTO_FOLDER, renderMarkdown, type ExportDay } from '@/lib/export/markdown';
import type { Settings } from '@/lib/settings';

/** One note per day, flat, named by the filename template, with any photos in a folder beside. */
export async function buildZip(
  days: readonly ExportDay[],
  settings: Pick<Settings, 'filenameTemplate' | 'includeSnippets'>,
): Promise<Uint8Array<ArrayBuffer>> {
  // Only needed for a month export, so it stays out of the main bundle.
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const day of days) {
    zip.file(
      filenameFor(settings.filenameTemplate, day.date),
      renderMarkdown(day, { includeSnippets: settings.includeSnippets }),
    );
    for (const { name, bytes } of day.photos ?? []) {
      // JPEGs don't compress any further.
      zip.file(`${PHOTO_FOLDER}/${name}`, bytes, { compression: 'STORE' });
    }
  }
  const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  return new Uint8Array(bytes);
}

/** `journal-2026-10.zip` for a month, `journal-2026-10-01_2026-10-14.zip` for any other range. */
export function zipName(from: string, to: string): string {
  const month = from.slice(0, 7);
  const wholeMonth = from.endsWith('-01') && to.startsWith(month) && addDays(to, 1).endsWith('-01');
  return wholeMonth ? `journal-${from.slice(0, 7)}.zip` : `journal-${from}_${to}.zip`;
}
