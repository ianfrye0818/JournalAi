import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// Same origin for the API in development, as in production.
const proxy = { '/api': { target: process.env.API_PROXY ?? 'http://localhost:3000' } };

export default defineConfig({
  resolve: { tsconfigPaths: true },
  server: { proxy },
  preview: { proxy },
  // The server's CSP blocks data: URLs for fonts and scripts, so never inline files as those.
  build: { assetsInlineLimit: 0 },
  test: { globals: true, setupFiles: ['./src/test-setup.ts'] },
  plugins: [
    tailwindcss(),
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    viteReact(),
    VitePWA({
      // Ask before swapping in a new version so half-written text isn't lost.
      registerType: 'prompt',
      includeManifestIcons: false,
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Scraplet',
        short_name: 'Scraplet',
        description: 'Capture moments during the day and write them up at night.',
        theme_color: '#7A240B',
        background_color: '#F6F1E8',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache the app shell so capture opens offline. Journal data lives in IndexedDB
        // (src/lib/db.ts); API responses are never cached here.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        importScripts: ['push-sw.js'],
        // The 512px icons are only for installing, so they aren't worth storing for offline.
        globIgnores: ['push-sw.js', '*512x512.png'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
});
