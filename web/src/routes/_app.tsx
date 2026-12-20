import { createFileRoute, Navigate, Outlet } from '@tanstack/react-router';

import { useAuth } from '@/lib/auth';

export const Route = createFileRoute('/_app')({ component: AppLayout });

function AppLayout() {
  return useAuth().signedIn ? <Outlet /> : <Navigate to="/sign-in" replace />;
}
