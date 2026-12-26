import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api/client';

export type StyleProfile = { samples: string; notes: string | null };

export const styleProfileQuery = queryOptions({
  queryKey: ['style-profile'],
  queryFn: () => api<StyleProfile | null>('/style-profile'),
});
