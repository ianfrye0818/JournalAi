import { api } from '@/lib/api/client';

/** Web Push on this device, for the evening reminder. */

export type PushSupport =
  | 'ok'
  | 'unsupported'
  /** iPhone and iPad only allow push in the Home Screen app. */
  | 'needs-install'
  | 'blocked';

export function pushSupport(): PushSupport {
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
    return isIos() && !window.matchMedia('(display-mode: standalone)').matches
      ? 'needs-install'
      : 'unsupported';
  }
  return Notification.permission === 'denied' ? 'blocked' : 'ok';
}

/** Asks for permission if needed and registers this device. Call it straight from a tap. */
export async function enablePush(): Promise<void> {
  // First, before any other await: Safari only prompts while the tap is still being handled.
  if ((await Notification.requestPermission()) !== 'granted') {
    throw new Error('Allow notifications for this app to get reminders.');
  }
  await register();
}

/** On launch: renews this device's registration if it already has permission. Never prompts. */
export async function renewPush(): Promise<void> {
  if (pushSupport() === 'ok' && Notification.permission === 'granted') await register();
}

/** Stops pushes to this device, e.g. before signing out. */
export async function releasePush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  // Unsubscribing in the browser is enough by itself: the server drops dead endpoints.
  await Promise.allSettled([
    api('/push/subscription', { method: 'DELETE', body: { endpoint: subscription.endpoint } }),
    subscription.unsubscribe(),
  ]);
}

/** Whether this device is registered for reminders. */
export const hasPush = async () => (await currentSubscription()) !== null;

async function register(): Promise<void> {
  const { publicKey } = await api<{ publicKey: string | null }>('/push/key');
  if (!publicKey) throw new Error('Reminders aren’t set up on this server.');
  const { pushManager } = await serviceWorker();
  const key = decodeBase64Url(publicKey);
  let subscription = await pushManager.getSubscription();
  // Made with another server key (the keys were replaced): it can't be used any more.
  if (subscription && !sameBytes(subscription.options.applicationServerKey, key)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const { endpoint, keys } = subscription.toJSON();
  await api('/push/subscription', { method: 'PUT', body: { endpoint, keys } });
}

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator && 'PushManager' in window)) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** The active service worker. It never becomes ready in `vite dev`, hence the timeout. */
function serviceWorker(): Promise<ServiceWorkerRegistration> {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('The app isn’t ready yet. Reload and try again.')), 10_000),
    ),
  ]);
}

function isIos(): boolean {
  // iPadOS reports itself as a Mac, but Macs have no touch screen.
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
  );
}

function decodeBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

function sameBytes(a: ArrayBuffer | null, b: Uint8Array): boolean {
  if (a?.byteLength !== b.byteLength) return false;
  const bytes = new Uint8Array(a);
  return b.every((byte, i) => byte === bytes[i]);
}
