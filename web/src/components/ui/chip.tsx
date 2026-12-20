import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

type ChipProps = Omit<ComponentProps<'button'>, 'children'> & {
  label: string;
  selected?: boolean;
  icon?: LucideIcon;
};

export function Chip({ label, selected, icon: Icon, className, ...rest }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'inline-flex min-h-10 items-center gap-1.5 rounded-[1.25rem] border px-4 py-1.5 text-left text-sm transition-colors disabled:opacity-50',
        selected ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface hover:bg-element',
        className,
      )}
      {...rest}
    >
      {Icon && <Icon aria-hidden className="size-4 shrink-0" />}
      {label}
    </button>
  );
}
