import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api/client';
import type { WeatherLocation } from '@/lib/api/types';

/** Places matching a city name or postcode; idle until there is something to search for. */
export const placesQuery = (q: string) =>
  queryOptions({
    queryKey: ['weather-places', q],
    queryFn: ({ signal }) =>
      api<WeatherLocation[]>(`/weather/places?${new URLSearchParams({ q })}`, { signal }),
    enabled: q.length >= 2,
    staleTime: Infinity,
  });
