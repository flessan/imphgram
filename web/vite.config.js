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
        name: 'IMPHGRAM — Platform Menulis & Berdiskusi',
        short_name: 'IMPHGRAM',
        description: 'Ruang komunitas independen untuk berdiskusi dan berbagi dokumen. Gratis untuk komunitas.',
        theme_color: '#e96148',
        background_color: '#f4f2eb',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        lang: 'id',
        categories: ['social', 'productivity', 'books'],
        icons: [
          {
            src: '/imphgram-icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ],
        shortcuts: [
          {
            name: 'Mulai Diskusi',
            short_name: 'Diskusi',
            description: 'Tulis ide baru di IMPHGRAM',
            url: '/?compose=true',
            icons: [{ src: '/imphgram-icon.svg', sizes: 'any', type: 'image/svg+xml' }]
          },
          {
            name: 'Jelajah',
            short_name: 'Jelajah',
            description: 'Temukan tulisan dan tag populer',
            url: '/explore',
            icons: [{ src: '/imphgram-icon.svg', sizes: 'any', type: 'image/svg+xml' }]
          },
          {
            name: 'Berkas',
            short_name: 'Berkas',
            description: 'Buka tulisan yang tersimpan',
            url: '/files',
            icons: [{ src: '/imphgram-icon.svg', sizes: 'any', type: 'image/svg+xml' }]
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
