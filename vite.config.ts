import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
  define: { __VERSION__: JSON.stringify(version) },
  // Relative base + hash routing: the same build works at a domain root, in a sub-folder, or on GitHub Pages.
  base: './',
  build: { target: 'es2022' },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        // Resolved against the origin, which every github.io project of one account shares: it must name this app.
        id: '/madar/', name: 'مَدار | MADAR', short_name: 'مَدار',
        description: 'رتّب أفكارك، نظّم يومك، وحقّق أهدافك.',
        lang: 'ar', dir: 'rtl', start_url: './', scope: './', display: 'standalone',
        background_color: '#0b1a30', theme_color: '#0b1a30', categories: ['productivity'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'مهمة جديدة', url: './#/today?new=1', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'ملاحظة جديدة', url: './#/notes?new=note', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'تسجيل صوتي', url: './#/notes?new=voice', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'التركيز', url: './#/focus', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}', 'bg/t/*.webp', 'bg/desert-1.webp'], navigateFallback: 'index.html', cleanupOutdatedCaches: true },
    }),
  ],
  test: { include: ['src/test/**/*.test.ts'] },
});
