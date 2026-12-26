import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { MailIcon } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';

import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/card';
import { TextField } from '@/components/ui/field';
import { ApiError } from '@/lib/api/client';
import { signupCheckQuery, type SignupProblem } from '@/lib/api/signup';
import { useAuth } from '@/lib/auth';
import { messageFor } from '@/lib/utils';

export const Route = createFileRoute('/_auth/sign-up')({
  validateSearch: ({ invite }: Record<string, unknown>): { invite?: string } =>
    typeof invite === 'string' ? { invite } : {},
  component: SignUp,
});

const PROBLEMS: Record<SignupProblem, string> = {
  missing: 'JournalAI is invite-only',
  not_found: 'This invite link isn’t valid',
  used: 'This invite was already used',
  expired: 'This invite has expired',
};

// Matches RegisterRequest in the backend.
const MIN_PASSWORD = 10;

function SignUp() {
  const { signUp } = useAuth();
  const { invite } = Route.useSearch();
  const check = useQuery(signupCheckQuery(invite));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      // On success the auth layout redirects to Today.
      await signUp({ email: email.trim(), password, invite });
    } catch (err) {
      setError(err instanceof ApiError ? err.messages.join('\n') : messageFor(err));
      setBusy(false);
    }
  };

  const signInLink = (
    <Link
      to="/sign-in"
      className="self-center p-3 text-sm font-semibold text-accent hover:underline"
    >
      Already have an account? Sign in
    </Link>
  );

  // If the check itself fails, show the form: the server decides on submit anyway.
  const problem = check.data?.problem;
  if (check.isPending || problem) {
    return (
      <Screen title="Start your journal" className="max-w-md">
        {problem ? (
          <EmptyState
            icon={MailIcon}
            title={PROBLEMS[problem]}
            description={
              problem === 'missing'
                ? 'Open the invite link you were sent to create an account.'
                : 'Ask whoever invited you for a new link.'
            }
          />
        ) : (
          <Skeleton className="h-40" />
        )}
        {signInLink}
      </Screen>
    );
  }

  return (
    <Screen title="Start your journal" className="max-w-md">
      <p className="-mt-4 text-ink-2">
        Capture moments during the day. Tonight, JournalAI helps you write them up.
      </p>
      <form className="flex flex-col gap-4" onSubmit={(e) => void submit(e)}>
        <TextField
          label="Email"
          type="email"
          autoComplete="username"
          placeholder="you@example.com"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD}
          hint={`At least ${MIN_PASSWORD} characters.`}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={error}
        />
        <Button type="submit" size="lg" loading={busy}>
          Create account
        </Button>
      </form>
      {signInLink}
    </Screen>
  );
}
