import { clearLocalData, db } from '@/lib/db';
import { snippetsRepo } from '@/lib/snippets';
import { syncStore } from '@/lib/sync/store';

const remote = (clientId: string, text: string, updatedAt: string) => ({
  id: `server-${clientId}`,
  clientId,
  text,
  source: 'text' as const,
  capturedAt: '2026-12-19T12:00:00.000Z',
  localDate: '2026-12-19',
  updatedAt,
  deletedAt: null,
  serverUpdatedAt: updatedAt,
});

describe('syncStore on IndexedDB', () => {
  beforeEach(clearLocalData);

  it('queues a new snippet until it is marked synced', async () => {
    const snippet = await snippetsRepo.add('  coffee with Sam ');
    expect(snippet.text).toBe('coffee with Sam');
    expect(await syncStore.countUnsynced()).toBe(1);
    expect(await syncStore.markSynced([snippet])).toBe(1);
    expect(await syncStore.countUnsynced()).toBe(0);
  });

  it('keeps an edit made during a push in the outbox', async () => {
    const sent = await snippetsRepo.add('first');
    await new Promise((resolve) => setTimeout(resolve, 5));
    await snippetsRepo.edit(sent.clientId, 'second');
    expect(await syncStore.markSynced([sent])).toBe(0);
    expect((await syncStore.unsynced(10))[0].text).toBe('second');
  });

  it('syncs deletes and hides them from the day', async () => {
    const snippet = await snippetsRepo.add('oops');
    await syncStore.markSynced([snippet]);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await snippetsRepo.remove(snippet.clientId);
    expect(await snippetsRepo.listByDate(snippet.localDate)).toEqual([]);
    expect((await syncStore.unsynced(10))[0].deletedAt).toBeInstanceOf(Date);
  });

  it('applies newer remote copies, keeps newer local ones, and saves the cursor', async () => {
    const mine = await snippetsRepo.add('local edit');
    const cursor = { since: '2026-12-19T12:00:00.000Z', afterId: 'x' };
    await syncStore.applyRemote(
      [remote(mine.clientId, 'old', '2020-01-01T00:00:00.000Z'), remote('b', 'new', cursor.since)],
      cursor,
    );
    expect((await db.snippets.get(mine.clientId))?.text).toBe('local edit');
    expect((await db.snippets.get('b'))?.text).toBe('new');
    expect(await syncStore.countUnsynced()).toBe(1);
    expect(await syncStore.getPullCursor()).toEqual(cursor);
  });
});
