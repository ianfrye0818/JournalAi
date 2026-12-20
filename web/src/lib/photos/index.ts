import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';

import { photosApi } from '@/lib/api/photos';
import { db, type Photo } from '@/lib/db';
import { onForeground } from '@/lib/foreground';
import { toJournalPhoto } from '@/lib/photos/resize';
import { createPhotoSync } from '@/lib/photos/sync';

/** The app's one photo sync. The auth context starts and stops it with snippet sync. */
export const photoSync = createPhotoSync(photosApi, {
  onForeground,
  onOnline(callback) {
    window.addEventListener('online', callback);
    return () => window.removeEventListener('online', callback);
  },
});

export const photosRepo = {
  /** Shrinks a picked image and saves it here; it uploads when it can. */
  async add(file: Blob, localDate: string): Promise<void> {
    const { bytes, width, height } = await toJournalPhoto(file);
    const id = crypto.randomUUID();
    const addedAt = new Date();
    await db.transaction('rw', db.photos, db.photoFiles, async () => {
      await db.photos.add({ id, localDate, addedAt, width, height, status: 'pending' });
      await db.photoFiles.add({ id, bytes, usedAt: addedAt.getTime() });
    });
    void photoSync.sync();
  },

  async remove(id: string): Promise<void> {
    await db.transaction('rw', db.photos, db.photoFiles, async () => {
      const photo = await db.photos.get(id);
      if (!photo) return;
      await db.photoFiles.delete(id);
      // One that never left this device has nothing to delete on the server.
      if (photo.status === 'pending' && !photo.tried) await db.photos.delete(id);
      else await db.photos.update(id, { status: 'deleting' });
    });
    void photoSync.sync();
  },

  listByDate: (date: string): Promise<Photo[]> =>
    db.photos
      .where('localDate')
      .equals(date)
      .filter((p) => p.status !== 'deleting')
      .sortBy('addedAt'),

  /** The JPEG, from this device or else downloaded and kept. */
  async file(id: string): Promise<ArrayBuffer> {
    const stored = await db.photoFiles.get(id);
    if (stored) {
      void db.photoFiles.update(id, { usedAt: Date.now() }).catch(() => {});
      return stored.bytes;
    }
    const bytes = await photosApi.file(id);
    await db
      .transaction('rw', db.photos, db.photoFiles, async () => {
        // Not if it was deleted, or the account signed out, during the download.
        if ((await db.photos.get(id))?.status !== 'synced') return;
        await db.photoFiles.put({ id, bytes, usedAt: Date.now() });
      })
      // Showing it matters more than keeping it (the device may be full).
      .catch((err) => console.warn('Keeping a photo failed', err));
    return bytes;
  },
};

/** Undefined until the first read finishes. */
export const usePhotosByDate = (date: string) =>
  useLiveQuery(() => photosRepo.listByDate(date), [date]);

/** Live count of photos that are only on this device. */
export const usePendingPhotoCount = () =>
  useLiveQuery(() => db.photos.where('status').equals('pending').count(), [], 0);

/** Live photo counts per day. */
export const usePhotoCounts = () =>
  useLiveQuery(async () => {
    const counts = new Map<string, number>();
    await db.photos.each((p) => {
      if (p.status !== 'deleting') counts.set(p.localDate, (counts.get(p.localDate) ?? 0) + 1);
    });
    return [...counts].map(([localDate, count]) => ({ localDate, count }));
  });

/** An address for an `<img>`. `failed` when the file isn't here and couldn't be downloaded. */
export function usePhotoUrl(id: string): { url: string | null; failed: boolean; retry: () => void } {
  const [state, setState] = useState<{ url: string | null; failed: boolean }>({
    url: null,
    failed: false,
  });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    setState({ url: null, failed: false });
    photosRepo.file(id).then(
      (bytes) => {
        if (cancelled) return;
        url = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
        setState({ url, failed: false });
      },
      () => {
        if (!cancelled) setState({ url: null, failed: true });
      },
    );
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, attempt]);
  return { ...state, retry: () => setAttempt((n) => n + 1) };
}
