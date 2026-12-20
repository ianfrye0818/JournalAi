import { RefreshCwIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

import { Button } from '@/components/ui/button';
import { onForeground } from '@/lib/foreground';

const CHECK_EVERY_MS = 60 * 60 * 1000;

/** "New version" prompt on every screen. It also registers the service worker. */
export function PwaStatus() {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>();
  const missingFile = useMissingFile();
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({ onRegisteredSW: (_url, r) => setRegistration(r) });

  // Look for a new version every hour, and on return to the app: phones suspend it for days.
  useEffect(() => {
    if (!registration) return;
    // Offline or mid-deploy it fails; the next check gets it.
    const check = () => void registration.update().catch(() => undefined);
    const timer = setInterval(check, CHECK_EVERY_MS);
    const unsubscribe = onForeground(check);
    return () => {
      clearInterval(timer);
      unsubscribe();
    };
  }, [registration]);

  if (!needRefresh && !missingFile) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-surface py-2 pr-2 pl-4 shadow-lg"
    >
      <RefreshCwIcon aria-hidden className="size-5 shrink-0 text-accent" />
      <p className="flex-1 text-sm font-medium">A new version is ready.</p>
      <Button
        onClick={() => (needRefresh ? void updateServiceWorker(true) : window.location.reload())}
      >
        Update
      </Button>
    </div>
  );
}

/** True once a lazy-loaded file fails to load, usually because a deploy replaced it. */
function useMissingFile(): boolean {
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    const onError = () => setMissing(true);
    window.addEventListener('vite:preloadError', onError);
    return () => window.removeEventListener('vite:preloadError', onError);
  }, []);
  return missing;
}
