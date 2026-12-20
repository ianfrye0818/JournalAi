import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

/** A card that opens one day's page. */
export function DayLinkCard({ date, children }: { date: string; children: ReactNode }) {
  return (
    <Link
      to="/day/$date"
      params={{ date }}
      className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4 transition-colors hover:bg-element"
    >
      {children}
    </Link>
  );
}
