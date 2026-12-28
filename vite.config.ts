import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.CI ? '/MotoTrack/' : '/';

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.0.0'),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'pwa-192.png', 'pwa-512.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'MotoTrack',
        short_name: 'MotoTrack',
        description: 'Offline-first maintenance and fuel utility for car and phone',
        theme_color: '#070605',
        background_color: '#070605',
        display: 'standalone',
        orientation: 'any',
        scope: base,
        start_url: base,
        categories: ['utilities', 'productivity'],
        icons: [
          { src: 'pwa-64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // Exclude heavy on-demand chunks from upfront install precache
        globIgnores: ['**/jspdf*.js', '**/ocr*.js', '**/purify*.js'],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/assets\/(jspdf|ocr|purify).*\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'mototrack-lazy-libs',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': '/src',
    },
  },
});
