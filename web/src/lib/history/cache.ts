import { useLiveQuery } from 'dexie-react-hooks';

import type { DaySummary, DayView, Entry as ApiEntry } from '@/lib/api/types';
import { db, type Entry } from '@/lib/db';

/**
 * Read-through cache of server days and entries, so history reads offline and export has the
 * text on hand. The server stays the source of truth: every write here mirrors a response.
 */

const toRow = (date: string, entry: ApiEntry): Entry => ({
  localDate: date,
  title: entry.title,
  body: entry.body,
  tags: entry.tags,
  mood: entry.mood,
  inspiration: entry.inspiration,
  weather: entry.weather,
  updatedAt: new Date(entry.updatedAt),
});

export const historyCache = {
  /** Mirrors `GET /days`: saves every day it lists and forgets days it no longer does. */
  async saveDayList(list: DaySummary[]) {
    const listed = new Set(list.map((d) => d.date));
    await db.transaction('rw', db.days, db.entries, async () => {
      for (const table of [db.days, db.entries]) {
        const dates = (await table.toCollection().primaryKeys()) as string[];
        await table.bulkDelete(dates.filter((date) => !listed.has(date)));
      }
      await db.days.bulkPut(
        list.map(({ date, status, entryTitle }) => ({ localDate: date, status, entryTitle })),
      );
    });
  },

  /** Mirrors one `DayView` (from `GET /days/:date` or a flow mutation), entry included. */
  async saveDay(day: DayView) {
    const { date, status, entry } = day;
    // An untouched day comes back with no id; don't let it add an empty row to the history.
    if (!day.id && !entry) return;
    await db.transaction('rw', db.days, db.entries, async () => {
      await db.days.put({ localDate: date, status, entryTitle: entry?.title ?? null });
      if (entry) await db.entries.put(toRow(date, entry));
    });
  },

  async saveEntries(list: (ApiEntry & { date: string })[]) {
    await db.entries.bulkPut(list.map((entry) => toRow(entry.date, entry)));
  },

  /** Cached entry `updatedAt` (ms) by date, for deciding what to refetch. */
  async entryVersions(): Promise<Map<string, number>> {
    const rows = await db.entries.toArray();
    return new Map(rows.map((r) => [r.localDate, r.updatedAt.getTime()]));
  },

  /** Offline search over cached entries, newest first. */
  search(q: string, limit = 50): Promise<Entry[]> {
    const needle = q.toLowerCase();
    return db.entries
      .orderBy('localDate')
      .reverse()
      .filter((e) => `${e.title ?? ''}\n${e.body}`.toLowerCase().includes(needle))
      .limit(limit)
      .toArray();
  },
};

/** The cached day list, live; undefined until the first read finishes. */
export const useCachedDays = () => useLiveQuery(() => db.days.toArray());

/** Live (non-deleted) snippet counts per day on this device. */
export const useSnippetCounts = () =>
  useLiveQuery(async () => {
    const counts = new Map<string, number>();
    await db.snippets.each((s) => {
      if (!s.deletedAt) counts.set(s.localDate, (counts.get(s.localDate) ?? 0) + 1);
    });
    return [...counts].map(([localDate, count]) => ({ localDate, count }));
  });

/** One cached day and its entry, live; undefined until the first read finishes. */
export const useCachedDay = (date: string) =>
  useLiveQuery(
    async () => ({ day: await db.days.get(date), entry: await db.entries.get(date) }),
    [date],
  );
