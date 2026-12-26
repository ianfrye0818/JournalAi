import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const messageFor = (err: unknown) =>
  err instanceof Error && err.message ? err.message : 'Something went wrong. Try again.';
