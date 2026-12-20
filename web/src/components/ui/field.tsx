import { useId, type ComponentProps, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

const box =
  'w-full rounded-xl border border-line bg-surface px-4 text-base text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none disabled:opacity-60 aria-invalid:border-danger';

type Extras = { label?: string; hint?: ReactNode; error?: string | null };

function useField({ label, hint, error }: Extras) {
  const id = useId();
  const note = error || hint;
  return {
    control: { id, 'aria-invalid': !!error, 'aria-describedby': note ? `${id}-note` : undefined },
    wrap: (control: ReactNode) => (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={id} className="text-sm font-semibold text-ink-2">
            {label}
          </label>
        )}
        {control}
        {note && (
          <p
            id={`${id}-note`}
            role={error ? 'alert' : undefined}
            className={cn('text-sm whitespace-pre-line', error ? 'text-danger' : 'text-ink-3')}
          >
            {note}
          </p>
        )}
      </div>
    ),
  };
}

export function TextField({
  label,
  hint,
  error,
  className,
  ...rest
}: ComponentProps<'input'> & Extras) {
  const { control, wrap } = useField({ label, hint, error });
  return wrap(<input className={cn(box, 'h-12', className)} {...control} {...rest} />);
}

export function TextArea({
  label,
  hint,
  error,
  className,
  ...rest
}: ComponentProps<'textarea'> & Extras) {
  const { control, wrap } = useField({ label, hint, error });
  return wrap(
    <textarea
      className={cn(box, 'field-sizing-content min-h-30 resize-none py-3', className)}
      {...control}
      {...rest}
    />,
  );
}

export function Select({ label, hint, error, className, ...rest }: ComponentProps<'select'> & Extras) {
  const { control, wrap } = useField({ label, hint, error });
  return wrap(<select className={cn(box, 'h-12', className)} {...control} {...rest} />);
}

/** Moves focus here when it appears in response to a tap. */
export const focusEnd = (el: HTMLTextAreaElement | null) => {
  if (!el) return;
  el.focus();
  el.setSelectionRange(el.value.length, el.value.length);
};
