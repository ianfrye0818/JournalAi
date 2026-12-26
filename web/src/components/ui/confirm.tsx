import { AlertDialog } from '@base-ui/react/alert-dialog';
import { useSyncExternalStore } from 'react';

import { Button } from '@/components/ui/button';

type Request = {
  title: string;
  body?: string;
  action: string;
  cancel?: string;
  destructive?: boolean;
};

// The last request stays while the dialog animates out; `resolve` is null once answered.
let state: { request: Request | null; resolve: ((ok: boolean) => void) | null } = {
  request: null,
  resolve: null,
};
const listeners = new Set<() => void>();

function set(next: typeof state) {
  state = next;
  listeners.forEach((listener) => listener());
}

/** Asks a yes/no question; resolves false if dismissed. Needs `<ConfirmDialog />` mounted. */
export function confirm(request: Request): Promise<boolean> {
  state.resolve?.(false);
  return new Promise((resolve) => set({ request, resolve }));
}

function answer(ok: boolean) {
  state.resolve?.(ok);
  set({ ...state, resolve: null });
}

export function ConfirmDialog() {
  const { request, resolve } = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );

  return (
    <AlertDialog.Root open={resolve !== null} onOpenChange={(open) => !open && answer(false)}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-1/2 flex-col gap-3 rounded-3xl bg-surface p-6 shadow-xl transition data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
          <AlertDialog.Title className="text-lg font-semibold">{request?.title}</AlertDialog.Title>
          {request?.body && (
            <AlertDialog.Description className="text-ink-2">{request.body}</AlertDialog.Description>
          )}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => answer(false)}>
              {request?.cancel ?? 'Cancel'}
            </Button>
            <Button
              variant={request?.destructive ? 'danger' : 'primary'}
              onClick={() => answer(true)}
            >
              {request?.action}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
