import { createRootRoute, Navigate, Outlet } from '@tanstack/react-router';
import { Toaster } from 'sonner';

import { PwaStatus } from '@/components/pwa-status';
import { ConfirmDialog } from '@/components/ui/confirm';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: () => <Navigate to="/" replace />,
});

function RootLayout() {
  useKeyboardInset();
  return (
    <>
      <Outlet />
      {/* On every screen, sign-in included: it also registers the service worker. */}
      <PwaStatus />
      <ConfirmDialog />
      <Toaster
        position="top-center"
        theme="system"
        style={
          {
            '--normal-bg': 'var(--surface)',
            '--normal-text': 'var(--ink)',
            '--normal-border': 'var(--line)',
            '--border-radius': '1rem',
          } as React.CSSProperties
        }
      />
    </>
  );
}
