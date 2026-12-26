import { Switch } from '@base-ui/react/switch';

type ToggleRowProps = {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
};

export function ToggleRow({ label, hint, checked, disabled, onChange }: ToggleRowProps) {
  return (
    <label className="flex min-h-13 items-center justify-between gap-4 py-2">
      <span>
        {label}
        {hint && <span className="block text-sm text-ink-3">{hint}</span>}
      </span>
      <Switch.Root
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        className="flex h-7 w-12 shrink-0 rounded-full bg-selected p-0.5 transition-colors data-checked:bg-accent data-disabled:opacity-50"
      >
        <Switch.Thumb className="size-6 rounded-full bg-surface shadow-sm transition-transform data-checked:translate-x-5" />
      </Switch.Root>
    </label>
  );
}
