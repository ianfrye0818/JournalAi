import { Link } from '@tanstack/react-router';
import { ChevronLeftIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

type ScreenProps = {
  title?: string;
  /** Small uppercase line above the title (e.g. today's date). */
  eyebrow?: string;
  headerRight?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** A top-level page: serif heading over a readable column, clear of the tab bar. */
export function Screen({ title, eyebrow, headerRight, className, children }: ScreenProps) {
  return (
    <main
      className={cn(
        'page-x flex flex-col gap-4 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[calc(var(--tabbar)+2rem)]',
        className,
      )}
    >
      {title && (
        <header className="mb-2 flex items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h1 className="display">{title}</h1>
          </div>
          {headerRight}
        </header>
      )}
      {children}
    </main>
  );
}

type SubScreenProps = {
  title: string;
  back: '/' | '/days' | '/settings';
  backLabel: string;
  /** Action bar pinned to the bottom. */
  footer?: ReactNode;
  children: ReactNode;
};

/** A page opened from a tab: a slim header with a way back, and optionally a pinned footer. */
export function SubScreen({ title, back, backLabel, footer, children }: SubScreenProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 bg-page/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="page-x grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-2">
          <Link
            to={back}
            className="-ml-2 inline-flex min-h-11 items-center gap-0.5 justify-self-start rounded-full pr-3 pl-1 text-accent hover:bg-element"
          >
            <ChevronLeftIcon aria-hidden className="size-6" />
            {backLabel}
          </Link>
          <h1 className="truncate font-semibold">{title}</h1>
        </div>
      </header>
      <main className="page-x flex flex-1 flex-col gap-4 pt-4 pb-8">{children}</main>
      {footer && (
        <footer className="sticky bottom-[var(--keyboard)] z-20 border-t border-line bg-page">
          <div className="page-x flex flex-col gap-2 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        </footer>
      )}
    </div>
  );
}
