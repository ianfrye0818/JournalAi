import type { ListPhotosResponse, RemotePhoto } from '@/lib/api/types';
import { db, type Photo } from '@/lib/db';

/**
 * Photo sync, apart from snippet sync so a slow or failing upload never holds up text. Each run
 * asks the server what it has and, if it can store photos, uploads and deletes what's waiting.
 * Until R2 is set up there (`enabled` is false), photos simply stay on this device.
 *
 * Uploads and deletes are idempotent, so a run can stop anywhere and start over.
 */

export type PhotoTransport = {
  list(signal: AbortSignal): Promise<ListPhotosResponse>;
  upload(photo: RemotePhoto, bytes: ArrayBuffer, signal: AbortSignal): Promise<void>;
  remove(id: string, signal: AbortSignal): Promise<void>;
};

export type PhotoTriggers = {
  onForeground(callback: () => void): () => void;
  onOnline(callback: () => void): () => void;
};

const RETRY_BASE_MS = 10_000;
const RETRY_MAX_MS = 10 * 60_000;
/** Files of uploaded photos kept on the device; older ones are downloaded again when opened. */
export const KEEP_FILES = 200;

const waiting = () => db.photos.where('status').anyOf('pending', 'deleting');

/** Makes the uploaded photos on this device match the server's; waiting ones are left alone. */
async function applyRemote(remote: RemotePhoto[]) {
  await db.transaction('rw', db.photos, db.photoFiles, async () => {
    const local = new Map((await db.photos.toArray()).map((p) => [p.id, p]));
    const listed = new Set(remote.map((p) => p.id));
    const gone = [...local.values()].filter((p) => p.status === 'synced' && !listed.has(p.id));
    await db.photos.bulkDelete(gone.map((p) => p.id));
    await db.photoFiles.bulkDelete(gone.map((p) => p.id));
    await db.photos.bulkPut(
      remote
        .filter((p) => (local.get(p.id)?.status ?? 'synced') === 'synced')
        .map((p) => ({ ...p, addedAt: new Date(p.addedAt), status: 'synced' as const })),
    );
  });
}

export async function pruneFiles(keep = KEEP_FILES) {
  await db.transaction('rw', db.photos, db.photoFiles, async () => {
    const synced = new Set(await db.photos.where('status').equals('synced').primaryKeys());
    const oldestFirst = (await db.photoFiles.orderBy('usedAt').primaryKeys()).filter((id) =>
      synced.has(id),
    );
    await db.photoFiles.bulkDelete(oldestFirst.slice(0, Math.max(0, oldestFirst.length - keep)));
  });
}

export function createPhotoSync(transport: PhotoTransport, triggers: PhotoTriggers) {
  /** Aborted on stop; null while signed out. */
  let session: AbortController | null = null;
  let running: Promise<void> | null = null;
  let again = false;
  let failures = 0;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let unsubscribers: (() => void)[] = [];

  async function upload(photo: Photo, signal: AbortSignal) {
    const file = await db.photoFiles.get(photo.id);
    if (!file) {
      // The browser lost the file; there's nothing left to upload.
      await db.photos.delete(photo.id);
      return;
    }
    await db.photos.update(photo.id, { tried: true });
    const { id, localDate, addedAt, width, height } = photo;
    await transport.upload(
      { id, localDate, addedAt: addedAt.toISOString(), width, height },
      file.bytes,
      signal,
    );
    signal.throwIfAborted();
    // Unless it was deleted meanwhile, in which case the next round deletes it there too.
    await db.photos.where({ id, status: 'pending' }).modify({ status: 'synced' });
  }

  async function remove(photo: Photo, signal: AbortSignal) {
    await transport.remove(photo.id, signal);
    signal.throwIfAborted();
    await db.photos.delete(photo.id);
  }

  async function run(signal: AbortSignal) {
    const { enabled, photos } = await transport.list(signal);
    signal.throwIfAborted();
    await applyRemote(photos);
    if (!enabled) return;

    let failure: unknown;
    for (const photo of await waiting().sortBy('addedAt')) {
      // It may have been deleted since the list was read.
      const current = await db.photos.get(photo.id);
      if (!current) continue;
      try {
        await (current.status === 'deleting' ? remove : upload)(current, signal);
      } catch (err) {
        signal.throwIfAborted();
        // One photo the server won't take shouldn't hold up the rest.
        const status = (err as { status?: number } | null)?.status ?? 0;
        if (![409, 413, 415].includes(status)) throw err;
        failure = err;
      }
    }
    await pruneFiles();
    if (failure) throw failure;
  }

  function sync(): Promise<void> {
    const current = session;
    if (!current) return Promise.resolve();
    clearTimeout(retryTimer);
    if (running) {
      again = true;
      return running;
    }
    running = run(current.signal)
      .then(() => {
        failures = 0;
      })
      .catch((err: unknown) => {
        if (current.signal.aborted) return;
        console.warn('Photo sync failed', err);
        failures += 1;
        const delay = Math.min(RETRY_BASE_MS * 2 ** (failures - 1), RETRY_MAX_MS);
        retryTimer = setTimeout(() => void sync(), delay);
      })
      .finally(() => {
        running = null;
        if (again) {
          again = false;
          void sync();
        }
      });
    return running;
  }

  async function settle() {
    while (running) await running;
  }

  return {
    start() {
      if (session) return;
      session = new AbortController();
      const trigger = () => void sync();
      unsubscribers = [triggers.onForeground(trigger), triggers.onOnline(trigger)];
      trigger();
    },

    /** Cancels any upload in progress; it starts over next time. */
    stop() {
      session?.abort();
      session = null;
      again = false;
      failures = 0;
      clearTimeout(retryTimer);
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      unsubscribers = [];
    },

    /** Wait for this after stopping, before erasing local data. */
    settle,
    sync,

    /** Tries to finish everything now. Resolves true only if nothing is left waiting. */
    async flush(timeoutMs = 10_000): Promise<boolean> {
      if ((await waiting().count()) === 0) return true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, timeoutMs);
      });
      await Promise.race([sync().then(settle), timeout]);
      clearTimeout(timer);
      return (await waiting().count()) === 0;
    },
  };
}
