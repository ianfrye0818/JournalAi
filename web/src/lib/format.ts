import { parseLocalDate } from '@/lib/dates';

/** Formats a `YYYY-MM-DD` journal date in the reader's language. */
export const formatDay = (date: string, options: Intl.DateTimeFormatOptions) =>
  parseLocalDate(date).toLocaleDateString(undefined, options);

export const fullDay = (date: string) =>
  formatDay(date, { weekday: 'long', month: 'long', day: 'numeric' });

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
