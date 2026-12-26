import { queryOptions } from '@tanstack/react-query';

import { api } from '@/lib/api/client';

/** Why an account can't be created. */
export type SignupProblem = 'missing' | 'not_found' | 'used' | 'expired';

export type Invite = { id: string; expiresAt: string };

export const signupApi = {
  createInvite: () => api<{ token: string }>('/signup/invites', { method: 'POST' }),
  revokeInvite: (id: string) => api<void>(`/signup/invites/${id}`, { method: 'DELETE' }),
};

export const signupCheckQuery = (invite?: string) =>
  queryOptions({
    queryKey: ['signup-check', invite],
    queryFn: () =>
      api<{ problem: SignupProblem | null }>('/signup/check', { method: 'POST', body: { invite } }),
    retry: false,
    // Not while the form is being filled in; the server checks again on submit.
    staleTime: Infinity,
  });

export const invitesQuery = queryOptions({
  queryKey: ['signup-invites'],
  queryFn: () => api<{ canInvite: boolean; invites: Invite[] }>('/signup/invites'),
});
