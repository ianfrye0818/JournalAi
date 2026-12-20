/*
 * Push handling, imported by the generated service worker (see workbox.importScripts in
 * vite.config.ts). Plain JS: this file is served as is.
 */

// Every push has to show something, or Safari withdraws the permission.
self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    // Not ours or malformed; the fallback text below still shows.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'JournalAI', {
      body: message.body || 'Take a moment to journal.',
      // Same tag = replace the earlier notification, and alert again.
      tag: message.tag || 'journalai',
      renotify: true,
      icon: '/pwa-192x192.png',
      badge: '/pwa-64x64.png',
      data: { url: message.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin);
  // Only ever open this app.
  const target = url.origin === self.location.origin ? url.href : self.location.origin;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows[0];
      if (!open) return self.clients.openWindow(target);
      // Bring the open app forward as it is: navigating would lose a half-filled form.
      return open.focus();
    })(),
  );
});
