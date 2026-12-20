import { createFileRoute, Link } from '@tanstack/react-router';
import { useState, type SubmitEvent } from 'react';

import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { authApi } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth';
import { messageFor } from '@/lib/utils';

export const Route = createFileRoute('/_auth/forgot-password')({ component: ForgotPassword });

// Matches ResetPasswordRequest in the backend.
const MIN_PASSWORD = 10;

/** Two steps: email a 6-digit code, then trade it for a new password (which also signs in). */
function ForgotPassword() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (job: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await job();
    } catch (err) {
      setError(err instanceof ApiError ? err.messages.join('\n') : messageFor(err));
    }
    setBusy(false);
  };
  const sendCode = () =>
    run(async () => {
      await authApi.requestPasswordReset(email.trim());
      setSent(true);
    });
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    void (sent ? run(() => resetPassword({ email: email.trim(), code, password })) : sendCode());
  };

  return (
    <Screen title="Reset password" className="max-w-md">
      <p role="status" className="-mt-4 text-ink-2">
        {sent
          ? `If ${email.trim()} has an account, a code is on its way. It expires in 15 minutes. Other devices will be signed out.`
          : 'We’ll email you a 6-digit code.'}
      </p>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <TextField
          label="Email"
          type="email"
          autoComplete="username"
          placeholder="you@example.com"
          required
          disabled={sent}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={sent ? null : error}
        />
        {sent && (
          <>
            <TextField
              label="Code"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              required
              pattern="\d{6}"
              title="The 6-digit code from the email"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
            <TextField
              label="New password"
              type="password"
              autoComplete="new-password"
              required
              minLength={MIN_PASSWORD}
              hint={`At least ${MIN_PASSWORD} characters.`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={error}
            />
          </>
        )}
        <Button type="submit" size="lg" loading={busy}>
          {sent ? 'Set password and sign in' : 'Email me a code'}
        </Button>
        {sent && (
          <Button variant="ghost" disabled={busy} onClick={() => void sendCode()}>
            Send a new code
          </Button>
        )}
      </form>
      <Link
        to="/sign-in"
        className="self-center p-3 text-sm font-semibold text-accent hover:underline"
      >
        Back to sign in
      </Link>
    </Screen>
  );
}
