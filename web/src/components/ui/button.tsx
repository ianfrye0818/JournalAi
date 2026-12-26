import { Loader2Icon, type LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

const variants = {
  primary: 'bg-accent text-on-accent enabled:hover:bg-accent-press',
  secondary: 'bg-element text-ink enabled:hover:bg-selected',
  ghost: 'text-accent enabled:hover:bg-element',
  danger: 'bg-danger text-on-danger enabled:hover:opacity-90',
};

type ButtonProps = ComponentProps<'button'> & {
  variant?: keyof typeof variants;
  size?: 'md' | 'lg';
  icon?: LucideIcon;
  loading?: boolean;
};

export function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:opacity-50',
        size === 'lg' ? 'min-h-13 px-6' : 'min-h-11 px-4 text-sm',
        variants[variant],
        className,
      )}
      {...rest}
    >
      {loading ? (
        <Loader2Icon aria-hidden className="size-5 animate-spin" />
      ) : (
        Icon && <Icon aria-hidden className="size-4.5" />
      )}
      {children}
    </button>
  );
}

type IconButtonProps = Omit<ComponentProps<'button'>, 'children'> & {
  icon: LucideIcon;
  /** Required: icon-only controls have no visible text. */
  label: string;
  filled?: boolean;
};

export function IconButton({ icon: Icon, label, filled, className, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-40',
        filled
          ? 'bg-accent text-on-accent enabled:hover:bg-accent-press'
          : 'text-ink-2 enabled:hover:bg-element',
        className,
      )}
      {...rest}
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}
