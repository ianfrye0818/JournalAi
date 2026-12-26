import type { Weather } from '@/lib/api/types';

/** `72°F, clear (high 75°, low 60°)`, or without the first number for a past day. */
export function describeWeather({ temperature, condition, high, low, unit }: Weather): string {
  const letter = unit === 'celsius' ? 'C' : 'F';
  return temperature === null
    ? `${condition}, high ${high}°${letter}, low ${low}°`
    : `${temperature}°${letter}, ${condition.toLowerCase()} (high ${high}°, low ${low}°)`;
}

/** The city alone; the region and country only matter when choosing it. */
export const shortPlace = (place: string) => place.split(',')[0];
