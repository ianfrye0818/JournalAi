import { createFileRoute, Outlet } from '@tanstack/react-router';

import { AppNav } from '@/components/app-nav';

export const Route = createFileRoute('/_app/_tabs')({
  component: () => (
    <>
      <AppNav />
      <Outlet />
    </>
  ),
});
