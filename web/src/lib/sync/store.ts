import { useLiveQuery } from 'dexie-react-hooks';

import type { PullCursor } from '@/lib/api/types';
import { db } from '@/lib/db';
import type { SyncStore } from '@/lib/sync/engine';
import { fromRemote, shouldApplyRemote } from '@/lib/sync/merge';

const PULL_CURSOR_KEY = 'sync.pullCursor';
const OWNER_KEY = 'sync.ownerId';

const pending = () => db.snippets.where('pending').equals(1);

async function getValue<T>(key: string): Promise<T | null> {
  return ((await db.kv.get(key))?.value as T | undefined) ?? null;
}

/** The IndexedDB side of the sync engine. */
export const syncStore: SyncStore = {
  unsynced: async (limit) => (await pending().sortBy('updatedAt')).slice(0, limit),

  countUnsynced: () => pending().count(),

  markSynced: (rows) =>
    db.transaction('rw', db.snippets, async () => {
      let marked = 0;
      for (const { clientId, updatedAt } of rows) {
        const row = await db.snippets.get(clientId);
        // A local edit made while the push was in flight stays unsynced.
        if (row?.updatedAt.getTime() !== updatedAt.getTime()) continue;
        await db.snippets.update(clientId, { syncedAt: updatedAt, pending: 0 });
        marked += 1;
      }
      return marked;
    }),

  applyRemote: (remote, cursor) =>
    db.transaction('rw', db.snippets, db.kv, async () => {
      const local = await db.snippets.bulkGet(remote.map((item) => item.clientId));
      const rows = remote.filter((item, i) => shouldApplyRemote(local[i], item));
      await db.snippets.bulkPut(rows.map((item) => ({ ...fromRemote(item), pending: 0 })));
      if (cursor) await db.kv.put({ key: PULL_CURSOR_KEY, value: cursor });
    }),

  getPullCursor: () => getValue<PullCursor>(PULL_CURSOR_KEY),
};

/** The account whose journal is on this device; null before the first sign-in. */
export const getSyncOwner = () => getValue<string>(OWNER_KEY);
export const setSyncOwner = (userId: string) => db.kv.put({ key: OWNER_KEY, value: userId });

/** Live count of snippets waiting to push. */
export const usePendingSnippetCount = () => useLiveQuery(() => pending().count(), [], 0);
