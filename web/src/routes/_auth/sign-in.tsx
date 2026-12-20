import { createFileRoute, Link } from '@tanstack/react-router';
import { useState, type SubmitEvent } from 'react';

import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { ApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth';
import { messageFor } from '@/lib/utils';

export const Route = createFileRoute('/_auth/sign-in')({ component: SignIn });

function SignIn() {
  const { signIn } = useAuth();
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
      await signIn({ email: email.trim(), password });
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 401
          ? 'That email and password don’t match.'
          : messageFor(err),
      );
      setBusy(false);
    }
  };

  return (
    <Screen title="Welcome back" className="max-w-md">
      <p className="-mt-4 text-ink-2">Sign in to keep your journal in sync.</p>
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
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={error}
        />
        <Button type="submit" size="lg" loading={busy}>
          Sign in
        </Button>
      </form>
      <div className="flex flex-col items-center text-sm font-semibold text-accent">
        <Link to="/forgot-password" className="p-3 hover:underline">
          Forgot password?
        </Link>
        <Link to="/sign-up" className="p-3 hover:underline">
          New here? Create an account
        </Link>
      </div>
    </Screen>
  );
}
