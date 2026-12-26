import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api/client';
import type { Memory, MemoryPatch } from '@/lib/api/types';

export const memoriesApi = {
  update: (id: string, patch: MemoryPatch) =>
    api<Memory>(`/memories/${id}`, { method: 'PATCH', body: patch }),
  remove: (id: string) => api<void>(`/memories/${id}`, { method: 'DELETE' }),
};

export const memoriesQuery = queryOptions({
  queryKey: ['memories'],
  queryFn: async () => (await api<{ memories: Memory[] }>('/memories')).memories,
});
