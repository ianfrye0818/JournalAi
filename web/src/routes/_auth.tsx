import { createFileRoute, Navigate, Outlet } from '@tanstack/react-router';

import { useAuth } from '@/lib/auth';

export const Route = createFileRoute('/_auth')({ component: AuthLayout });

function AuthLayout() {
  return useAuth().signedIn ? <Navigate to="/" replace /> : <Outlet />;
}
