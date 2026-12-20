import { useSyncExternalStore } from 'react';

import { snippetsApi } from '@/lib/api/snippets';
import { onForeground } from '@/lib/foreground';
import { createSyncEngine, type SyncState } from '@/lib/sync/engine';
import { syncStore } from '@/lib/sync/store';

export { getSyncOwner, setSyncOwner, usePendingSnippetCount } from '@/lib/sync/store';

/** The app's one sync engine. The auth context starts it on sign-in and stops it on sign-out. */
export const syncEngine = createSyncEngine({
  transport: snippetsApi,
  store: syncStore,
  triggers: {
    onForeground,
    onConnectivity(callback) {
      const report = () => callback(navigator.onLine);
      window.addEventListener('online', report);
      window.addEventListener('offline', report);
      report();
      return () => {
        window.removeEventListener('online', report);
        window.removeEventListener('offline', report);
      };
    },
  },
});

export function useSyncState(): SyncState {
  return useSyncExternalStore(syncEngine.subscribe, syncEngine.getState);
}
