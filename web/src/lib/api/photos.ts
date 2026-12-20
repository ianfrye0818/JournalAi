import { api, apiFile } from '@/lib/api/client';
import type { ListPhotosResponse, RemotePhoto } from '@/lib/api/types';

const photo = (id: string) => `/photos/${encodeURIComponent(id)}`;

export const photosApi = {
  list: (signal?: AbortSignal) => api<ListPhotosResponse>('/photos', { signal }),
  /** Safe to repeat: the server recognizes the id. */
  upload: ({ id, localDate, addedAt, width, height }: RemotePhoto, bytes: ArrayBuffer, signal?: AbortSignal) => {
    const query = new URLSearchParams({
      localDate,
      addedAt,
      width: String(width),
      height: String(height),
    });
    const body = new Blob([bytes], { type: 'image/jpeg' });
    return api<void>(`${photo(id)}?${query}`, { method: 'PUT', body, signal });
  },
  remove: (id: string, signal?: AbortSignal) => api<void>(photo(id), { method: 'DELETE', signal }),
  file: (id: string) => apiFile(`${photo(id)}/file`),
};
