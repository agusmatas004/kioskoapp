import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        // Panel de gestión: aplicación aparte, instalable por separado.
        admin: resolve(import.meta.dirname, 'admin/index.html'),
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        // El panel tiene su propia página: no se reemplaza por la app del kiosco.
        navigateFallbackDenylist: [/^\/admin/],
      },
      manifest: {
        name: 'Tu Kiosquito',
        short_name: 'Tu Kiosquito',
        display: 'standalone',
        theme_color: '#14213D',
        background_color: '#F5F6F8',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
    {
      // El panel usa su propio manifest (/admin/manifest.webmanifest) para
      // instalarse como una app aparte: se quita el de la app del kiosco.
      name: 'panel-admin-manifest',
      enforce: 'post',
      transformIndexHtml: {
        order: 'post',
        handler(html, ctx) {
          if (!ctx.path.startsWith('/admin/')) return html
          return html.replace(/\s*<link rel="manifest" href="\/manifest\.webmanifest">/, '')
        },
      },
    },
  ],
})
