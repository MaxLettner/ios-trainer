import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/ios-trainer/',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Crosstrainer Tracker',
        short_name: 'Crosstrainer',
        lang: 'de',
        display: 'standalone',
        start_url: '/ios-trainer/',
        scope: '/ios-trainer/',
        background_color: '#24273a',
        theme_color: '#24273a',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,wasm,gz}'],
        maximumFileSizeToCacheInBytes: 30_000_000
      }
    })
  ]
})
