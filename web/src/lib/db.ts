import Dexie, { type EntityTable, type Table } from 'dexie';

import type { DayStatus, Inspiration, Weather } from '@/lib/api/types';
import { clearSettings } from '@/lib/settings';

/**
 * The journal on this device (IndexedDB). Snippets are written here first and follow to the server
 * through the sync engine; days and entries are read-through caches of server state.
 */

export type SnippetSource = 'text' | 'voice' | 'share';

export type Snippet = {
  /** Generated on the device; the server dedupes on (userId, clientId). */
  clientId: string;
  text: string;
  source: SnippetSource;
  capturedAt: Date;
  /** `YYYY-MM-DD`, fixed at capture time using the rollover hour. */
  localDate: string;
  updatedAt: Date;
  deletedAt: Date | null;
  /** Null, or older than `updatedAt`, means the change still needs pushing. */
  syncedAt: Date | null;
};

export type SnippetRow = Snippet & {
  /** 1 while waiting to push, 0 once synced. Derived, because IndexedDB can't compare columns. */
  pending: 0 | 1;
};

export type Day = { localDate: string; status: DayStatus; entryTitle: string | null };

export type Entry = {
  localDate: string;
  title: string | null;
  body: string;
  tags: string[];
  mood: string | null;
  /** Missing on rows cached before entries had them. */
  inspiration?: Inspiration | null;
  weather?: Weather | null;
  updatedAt: Date;
};

export type Photo = {
  /** Generated on the device; also its id on the server. */
  id: string;
  /** The journal day it belongs to. */
  localDate: string;
  addedAt: Date;
  width: number;
  height: number;
  /** `pending` waits to upload, and `deleting` waits to be deleted from the server. */
  status: 'pending' | 'synced' | 'deleting';
  /** An upload was started, so the server may have it even while it's still pending. */
  tried?: boolean;
};

/** The JPEG, as bytes: Safari has lost Blobs stored in IndexedDB. */
export type PhotoFile = { id: string; bytes: ArrayBuffer; usedAt: number };

export const db = new Dexie('journalai') as Dexie & {
  snippets: EntityTable<SnippetRow, 'clientId'>;
  days: EntityTable<Day, 'localDate'>;
  entries: EntityTable<Entry, 'localDate'>;
  photos: EntityTable<Photo, 'id'>;
  /** Apart from `photos`, so listing a day doesn't read every file. Synced ones are a cache. */
  photoFiles: EntityTable<PhotoFile, 'id'>;
  /** Sync cursor and owner, here so the cursor moves in the same transaction as the rows. */
  kv: Table<{ key: string; value: unknown }, string>;
};

db.version(1).stores({
  snippets: 'clientId, localDate, pending',
  days: 'localDate',
  entries: 'localDate',
  kv: 'key',
});

db.version(2).stores({
  photos: 'id, localDate, status',
  photoFiles: 'id, usedAt',
});

/** Deletes everything stored for the account, e.g. when the account on this device changes. */
export async function clearLocalData() {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
  });
  clearSettings();
}
