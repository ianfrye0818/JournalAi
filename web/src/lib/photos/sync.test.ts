import type { RemotePhoto } from '@/lib/api/types';
import { db, type Photo } from '@/lib/db';
import { createPhotoSync, pruneFiles } from '@/lib/photos/sync';

const photo = (id: string, status: Photo['status'] = 'pending'): Photo => ({
  id,
  localDate: '2026-12-20',
  addedAt: new Date('2026-12-20T12:00:00Z'),
  width: 4,
  height: 3,
  status,
});
const save = async (row: Photo, usedAt = 1) => {
  await db.photos.put(row);
  await db.photoFiles.put({ id: row.id, bytes: new ArrayBuffer(2), usedAt });
};
const remote = (id: string): RemotePhoto => ({
  id,
  localDate: '2026-12-20',
  addedAt: '2026-12-20T12:00:00.000Z',
  width: 4,
  height: 3,
});
const status = async (id: string) => (await db.photos.get(id))?.status;

function setup({ enabled = true, stored = [] as string[] } = {}) {
  const server = { enabled, stored: new Set(stored) };
  const transport = {
    list: vi.fn(async () => ({ enabled: server.enabled, photos: [...server.stored].map(remote) })),
    upload: vi.fn(async (p: RemotePhoto) => void server.stored.add(p.id)),
    remove: vi.fn(async (id: string) => void server.stored.delete(id)),
  };
  let foreground = () => {};
  const sync = createPhotoSync(transport, {
    onForeground: (callback) => ((foreground = callback), () => {}),
    onOnline: () => () => {},
  });
  return { server, transport, sync, foreground: () => foreground() };
}

describe('photo sync', () => {
  let current: ReturnType<typeof setup>;
  const start = async (options?: Parameters<typeof setup>[0]) => {
    current = setup(options);
    current.sync.start();
    await current.sync.settle();
    return current;
  };

  beforeEach(async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await Promise.all([db.photos.clear(), db.photoFiles.clear()]);
  });
  afterEach(() => current.sync.stop());

  it('keeps photos on the device until the server can store them, then uploads', async () => {
    await save(photo('a'));
    const { server, transport, sync, foreground } = await start({ enabled: false });
    expect(transport.upload).not.toHaveBeenCalled();
    expect(await status('a')).toBe('pending');
    expect(await db.photoFiles.count()).toBe(1);
    expect(await sync.flush()).toBe(false);

    server.enabled = true;
    foreground();
    await sync.settle();
    expect(await status('a')).toBe('synced');
    expect(await sync.flush()).toBe(true);
  });

  it('keeps photos when the upload fails', async () => {
    await save(photo('a'));
    current = setup();
    current.transport.upload.mockRejectedValue(Object.assign(new Error(), { status: 502 }));
    current.sync.start();
    await current.sync.settle();
    expect(await status('a')).toBe('pending');
    expect(await db.photoFiles.get('a')).toBeDefined();
  });

  it('uploads the rest when the server refuses one', async () => {
    await save(photo('a'));
    await save(photo('b'));
    current = setup();
    current.transport.upload.mockImplementationOnce(async () => {
      throw Object.assign(new Error(), { status: 415 });
    });
    current.sync.start();
    await current.sync.settle();
    expect([await status('a'), await status('b')].sort()).toEqual(['pending', 'synced']);
  });

  it('mirrors what other devices added and deleted', async () => {
    await save(photo('gone', 'synced'));
    await start({ stored: ['new'] });
    expect(await status('gone')).toBeUndefined();
    expect(await db.photoFiles.get('gone')).toBeUndefined();
    expect(await status('new')).toBe('synced');
  });

  it('deletes on the server, without bringing the photo back', async () => {
    await db.photos.put(photo('a', 'deleting'));
    const { server } = await start({ stored: ['a'] });
    expect(server.stored.size).toBe(0);
    expect(await status('a')).toBeUndefined();
  });

  it('deletes a photo that was removed while it uploaded', async () => {
    await save(photo('a'));
    current = setup();
    current.transport.upload.mockImplementationOnce(async (p: RemotePhoto) => {
      current.server.stored.add(p.id);
      await db.photos.update('a', { status: 'deleting' });
      void current.sync.sync();
    });
    current.sync.start();
    await current.sync.settle();
    expect(await current.sync.flush()).toBe(true);
    expect(current.server.stored.size).toBe(0);
  });

  it('writes nothing after it was stopped', async () => {
    await save(photo('a'));
    current = setup({ stored: ['other'] });
    current.sync.start();
    current.sync.stop();
    await current.sync.settle();
    expect(await status('other')).toBeUndefined();
    expect(await status('a')).toBe('pending');
  });

  it('only forgets files that are uploaded, least recently used first', async () => {
    current = setup();
    await save(photo('waiting'), 1);
    await save(photo('old', 'synced'), 2);
    await save(photo('recent', 'synced'), 3);
    await pruneFiles(1);
    expect((await db.photoFiles.toCollection().primaryKeys()).sort()).toEqual(['recent', 'waiting']);
    expect(await status('old')).toBe('synced');
  });
});
