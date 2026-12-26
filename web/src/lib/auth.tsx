import { useQueryClient } from '@tanstack/react-query';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { authApi } from '@/lib/api/auth';
import { api, setAuthToken, setUnauthorizedHandler } from '@/lib/api/client';
import type { Credentials, PasswordReset, User } from '@/lib/api/types';
import { clearLocalData } from '@/lib/db';
import { photoSync } from '@/lib/photos';
import { releasePush, renewPush } from '@/lib/push';
import { updateSettings } from '@/lib/settings';
import { getSyncOwner, setSyncOwner, syncEngine } from '@/lib/sync';

type Profile = Pick<
  User,
  | 'dayRolloverHour'
  | 'timezone'
  | 'monthlyRecap'
  | 'memoryEnabled'
  | 'reminderTime'
  | 'inspirationMode'
  | 'weatherLocation'
  | 'temperatureUnit'
>;

type AuthContextValue = {
  signedIn: boolean;
  /** Null while signed out, and after a cold start until `/auth/me` answers (or while offline). */
  user: User | null;
  signIn: (credentials: Credentials) => Promise<void>;
  signUp: (credentials: Credentials & { invite?: string }) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (reset: PasswordReset) => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  deleteAccount: () => Promise<void>;
};

const startSync = () => {
  syncEngine.start();
  photoSync.start();
};
const stopSync = () => {
  syncEngine.stop();
  photoSync.stop();
};

const TOKEN_KEY = 'journalai:token';
const AuthContext = createContext<AuthContextValue | null>(null);

// Before the first render, so no query can run without it. Trusting the stored token lets the app
// open offline; a 401 signs out.
const storedToken = localStorage.getItem(TOKEN_KEY);
setAuthToken(storedToken);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [signedIn, setSignedIn] = useState(storedToken !== null);
  const [user, setUser] = useState<User | null>(null);

  const applyUser = (next: User) => {
    updateSettings({ rolloverHour: next.dayRolloverHour });
    setUser(next);
  };

  const forgetSession = () => {
    localStorage.removeItem(TOKEN_KEY);
    setAuthToken(null);
    setUser(null);
    setSignedIn(false);
    queryClient.clear();
  };

  const startSession = async ({ token, user: next }: { token: string; user: User }) => {
    // Never push one account's leftover snippets into another account.
    const owner = await getSyncOwner();
    if (owner && owner !== next.id) await clearLocalData();
    await setSyncOwner(next.id);
    localStorage.setItem(TOKEN_KEY, token);
    setAuthToken(token);
    applyUser(next);
    setSignedIn(true);
    // Pulls everything after the cursor; on a new device that restores every snippet.
    startSync();
    // Ask the browser not to evict snippets that haven't synced yet.
    void navigator.storage?.persist?.().catch(() => false);
  };

  useEffect(() => {
    // The token was revoked or expired. Unsynced snippets stay for this account's next sign-in.
    setUnauthorizedHandler(() => {
      stopSync();
      forgetSession();
    });

    let cancelled = false;
    if (storedToken) {
      startSync();
      authApi
        .me()
        .then((me) => {
          if (cancelled) return;
          applyUser(me);
          if (me.reminderTime) void renewPush().catch(() => {});
        })
        // Offline or server down: stay signed in with no profile yet.
        .catch(() => {});
    }
    return () => {
      cancelled = true;
      setUnauthorizedHandler(null);
      stopSync();
    };
    // Runs once on mount; everything it calls is stable.
  }, []);

  const value: AuthContextValue = {
    signedIn,
    user,
    signIn: async (credentials) => startSession(await authApi.login(credentials)),
    signUp: async (credentials) => {
      await startSession(await authApi.register(credentials));
      // Accounts start in UTC; reminders and recaps need the real one.
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      await value.updateProfile({ timezone }).catch(() => {});
    },
    resetPassword: async (reset) => startSession(await authApi.resetPassword(reset)),
    signOut: async () => {
      const flushed = (await Promise.all([syncEngine.flush(), photoSync.flush()])).every(Boolean);
      stopSync();
      await releasePush().catch(() => {});
      // The request reads the token as it starts, so it still carries it.
      authApi.logout().catch(() => {});
      forgetSession();
      // Only wipe once the server has everything. Otherwise unsynced snippets and photos wait on this device;
      // signing in as someone else wipes them first (see startSession).
      if (flushed) {
        await photoSync.settle();
        await clearLocalData();
      }
    },
    updateProfile: async (patch) =>
      applyUser(await api<User>('/auth/me', { method: 'PATCH', body: patch })),
    deleteAccount: async () => {
      stopSync();
      await Promise.all([syncEngine.settle(), photoSync.settle()]);
      try {
        await api<void>('/auth/me', { method: 'DELETE' });
      } catch (error) {
        startSync();
        throw error;
      }
      await releasePush().catch(() => {});
      forgetSession();
      await clearLocalData();
    },
  };

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
