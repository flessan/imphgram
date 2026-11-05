import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      manifest: {
        name: 'Anonimbuz — Platform Menulis & Berdiskusi',
        short_name: 'Anonimbuz',
        description: 'Platform sosial text-first untuk membaca, menulis, berdiskusi, dan berbagi ide melalui tulisan.',
        theme_color: '#ffffff',
        background_color: '#f0f2f5',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        lang: 'id',
        categories: ['social', 'productivity', 'books'],
        icons: [
          {
            src: '/anon-icon.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ],
        shortcuts: [
          {
            name: 'Buat Post',
            short_name: 'Post',
            description: 'Tulis ide baru di Anonimbuz',
            url: '/?compose=true',
            icons: [{ src: '/anon-icon.png', sizes: '512x512', type: 'image/png' }]
          },
          {
            name: 'Jelajah',
            short_name: 'Jelajah',
            description: 'Temukan tulisan dan tag populer',
            url: '/explore',
            icons: [{ src: '/anon-icon.png', sizes: '512x512', type: 'image/png' }]
          },
          {
            name: 'Bookmark',
            short_name: 'Bookmark',
            description: 'Buka tulisan yang tersimpan',
            url: '/bookmarks',
            icons: [{ src: '/anon-icon.png', sizes: '512x512', type: 'image/png' }]
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\.(png|jpg|jpeg|svg|gif|webp)$/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'image-cache',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 Days
              },
            },
          },
          {
            urlPattern: /\/api\/posts/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-posts-cache',
              networkTimeoutSeconds: 5,
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24, // 1 Day
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            },
          }
        ]
      }
    })
  ],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:3000',
    },
  },
});
