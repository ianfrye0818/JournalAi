import { useLiveQuery } from 'dexie-react-hooks';

import { localDate } from '@/lib/dates';
import { db, type Snippet } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import { syncEngine } from '@/lib/sync';

function clean(text: string): string {
  const body = text.trim();
  if (!body) throw new Error('Snippet text is empty');
  return body;
}

/** Changes a live snippet and marks it for pushing. */
async function change(clientId: string, patch: Partial<Snippet>) {
  await db.transaction('rw', db.snippets, async () => {
    const row = await db.snippets.get(clientId);
    if (!row || row.deletedAt) return;
    await db.snippets.update(clientId, { ...patch, updatedAt: new Date(), pending: 1 });
  });
  syncEngine.notifyLocalChange();
}

/** Local snippet writes; the sync engine pushes them. Deletes are soft so they can sync too. */
export const snippetsRepo = {
  async add(text: string): Promise<Snippet> {
    const now = new Date();
    const row: Snippet = {
      clientId: crypto.randomUUID(),
      text: clean(text),
      source: 'text',
      capturedAt: now,
      localDate: localDate(now, getSettings().rolloverHour),
      updatedAt: now,
      deletedAt: null,
      syncedAt: null,
    };
    await db.snippets.add({ ...row, pending: 1 });
    syncEngine.notifyLocalChange();
    return row;
  },

  /** Changes the text only; the snippet keeps its original capture time and day. */
  edit: async (clientId: string, text: string) => change(clientId, { text: clean(text) }),

  remove: (clientId: string) => change(clientId, { deletedAt: new Date() }),

  /** Live (non-deleted) snippets for a day, oldest first. */
  listByDate: (date: string): Promise<Snippet[]> =>
    db.snippets
      .where('localDate')
      .equals(date)
      .filter((s) => !s.deletedAt)
      .sortBy('capturedAt'),
};

/** Undefined until the first read finishes; re-renders whenever the day's snippets change. */
export const useSnippetsByDate = (date: string) =>
  useLiveQuery(() => snippetsRepo.listByDate(date), [date]);
