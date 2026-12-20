import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CopyIcon, LinkIcon, ShareIcon } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TextField } from '@/components/ui/field';
import { invitesQuery, signupApi } from '@/lib/api/signup';
import { plural } from '@/lib/format';
import { messageFor } from '@/lib/utils';

const DAY_MS = 24 * 60 * 60 * 1000;

/** For the app's admin: one-time links that let someone create an account. Hidden otherwise. */
export function InvitesSection() {
  const queryClient = useQueryClient();
  const { data } = useQuery(invitesQuery);
  const refresh = () => queryClient.invalidateQueries(invitesQuery);
  const onError = (err: unknown) => toast.error(messageFor(err));
  const create = useMutation({ mutationFn: signupApi.createInvite, onSuccess: refresh, onError });
  const revoke = useMutation({
    mutationFn: signupApi.revokeInvite,
    onSuccess: () => {
      // It may be the link on screen.
      create.reset();
      return refresh();
    },
    onError,
  });

  if (!data?.canInvite) return null;
  const link = create.data && `${window.location.origin}/sign-up?invite=${create.data.token}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link ?? '');
      toast.success('Link copied.');
    } catch {
      toast.error('Couldn’t copy. Select the link and copy it yourself.');
    }
  };

  return (
    <Card>
      <h2 className="eyebrow">Invites</h2>
      <p className="text-sm text-ink-2">
        People need a link from you to create an account. They can’t see your journal, but their
        entries use your AI credits.
      </p>
      {link && (
        <div className="flex flex-col gap-2 py-2">
          <TextField
            label="Invite link"
            hint="Works once and expires in 7 days. You won’t be able to see it again."
            readOnly
            value={link}
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className="flex gap-2">
            <Button variant="secondary" icon={CopyIcon} onClick={() => void copy()}>
              Copy
            </Button>
            {'share' in navigator && (
              <Button
                variant="secondary"
                icon={ShareIcon}
                onClick={() =>
                  void navigator.share({ title: 'JournalAI', url: link }).catch(() => undefined)
                }
              >
                Share
              </Button>
            )}
          </div>
        </div>
      )}
      <ul className="divide-y divide-line">
        {data.invites.map(({ id, expiresAt }) => (
          <li key={id} className="flex min-h-13 items-center justify-between gap-4">
            <span>
              Unused link
              <span className="block text-sm text-ink-3">
                Expires in{' '}
                {plural(Math.ceil((new Date(expiresAt).getTime() - Date.now()) / DAY_MS), 'day')}
              </span>
            </span>
            <Button
              variant="ghost"
              className="-mr-3"
              disabled={revoke.isPending}
              onClick={() => revoke.mutate(id)}
            >
              Revoke
            </Button>
          </li>
        ))}
      </ul>
      <Button
        variant="secondary"
        icon={LinkIcon}
        className="self-start"
        loading={create.isPending}
        onClick={() => create.mutate()}
      >
        Create invite link
      </Button>
    </Card>
  );
}
