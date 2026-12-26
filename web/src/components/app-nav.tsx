import { Link } from '@tanstack/react-router';
import { CalendarDaysIcon, PenLineIcon, SettingsIcon } from 'lucide-react';

const tabs = [
  { to: '/', label: 'Today', icon: PenLineIcon },
  { to: '/days', label: 'Days', icon: CalendarDaysIcon },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
] as const;

/** Tab bar along the bottom on phones (hidden while typing), a bar along the top on wider screens. */
export function AppNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur max-md:in-data-keyboard:hidden md:sticky md:top-0 md:bottom-auto md:border-t-0 md:border-b md:pb-0"
    >
      <div className="mx-auto flex items-center md:max-w-2xl md:gap-2 md:px-4 md:py-2">
        <span className="mr-auto hidden font-serif text-xl font-medium md:block">JournalAI</span>
        {tabs.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === '/' }}
            className="flex h-15 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-ink-2 data-[status=active]:text-accent md:h-10 md:flex-none md:flex-row md:gap-2 md:rounded-full md:px-4 md:text-sm md:hover:bg-element md:data-[status=active]:bg-accent-soft"
          >
            <Icon aria-hidden className="size-5.5 md:size-4" />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
