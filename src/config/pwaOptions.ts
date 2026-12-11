export interface PwaWorkboxOptions {
  globPatterns: string[]
  navigateFallback: string
  navigateFallbackDenylist: RegExp[]
  runtimeCaching: never[]
  cleanupOutdatedCaches: boolean
  clientsClaim: boolean
  skipWaiting: boolean
}

export interface PwaOptions {
  strategies: 'generateSW'
  registerType: 'autoUpdate'
  injectRegister: 'script-defer'
  manifest: false
  filename: string
  workbox: PwaWorkboxOptions
  devOptions: { enabled: boolean }
}

export const pwaOptions: PwaOptions = {
  strategies: 'generateSW',
  registerType: 'autoUpdate',
  injectRegister: 'script-defer',
  manifest: false,
  filename: 'sw.js',
  workbox: {
    globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff,woff2}'],
    navigateFallback: '/index.html',
    navigateFallbackDenylist: [/^\/api\//, /^\/v1\//, /^\/oauth/, /^\/drive\//],
    runtimeCaching: [],
    cleanupOutdatedCaches: true,
    clientsClaim: true,
    skipWaiting: true,
  },
  devOptions: { enabled: false },
}
