import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none';",
  'X-Content-Type-Options': 'nosniff',
};

function normalizeBasePath(rawBase?: string): string {
  if (!rawBase || rawBase.trim() === '') return '/';
  const withLeading = rawBase.startsWith('/') ? rawBase : `/${rawBase}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const brandMode = env.VITE_BRAND_MODE === 'institutional' ? 'institutional' : 'commercial';
  const basePath = normalizeBasePath(env.VITE_BASE_PATH ?? process.env.VITE_BASE_PATH);

  return {
    base: basePath,
    server: {
      headers: SECURITY_HEADERS,
    },
    preview: {
      headers: SECURITY_HEADERS,
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'script',
        scope: basePath,
        includeAssets: ['icons/icon-192.svg', 'icons/icon-512.svg'],
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          navigateFallback: `${basePath}index.html`,
          runtimeCaching: [
            {
              urlPattern: ({ request }) =>
                request.destination === 'document' ||
                request.destination === 'script' ||
                request.destination === 'style' ||
                request.destination === 'image',
              handler: 'CacheFirst',
              options: {
                cacheName: 'pulseline-offline-shell-v1',
                expiration: {
                  maxEntries: 64,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
              },
            },
          ],
        },
        manifest: {
          name:
            brandMode === 'commercial'
              ? 'PULSELINE: NIGHT SHIFT'
              : 'Code Blue: Outram 02:17 (Pilot)',
          short_name: brandMode === 'commercial' ? 'Pulseline' : 'CodeBlue',
          description:
            'High-pressure cardiac telemetry and hospital switchboard crisis simulation.',
          theme_color: '#090d14',
          background_color: '#090d14',
          display: 'standalone',
          orientation: 'any',
          start_url: basePath,
          scope: basePath,
          icons: [
            {
              src: `${basePath}icons/icon-192.svg`,
              sizes: '192x192',
              type: 'image/svg+xml',
              purpose: 'any maskable',
            },
            {
              src: `${basePath}icons/icon-512.svg`,
              sizes: '512x512',
              type: 'image/svg+xml',
              purpose: 'any maskable',
            },
          ],
        },
      }),
    ],
    define: {
      __BRAND_MODE__: JSON.stringify(brandMode),
    },
  };
});
