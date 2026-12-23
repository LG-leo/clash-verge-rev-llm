import path from 'node:path'

import legacy from '@vitejs/plugin-legacy'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import svgr from 'vite-plugin-svgr'

const isTauriBuild = Boolean(process.env.TAURI_ENV_PLATFORM)
const webShimAliases = isTauriBuild
  ? {}
  : {
      '@tauri-apps/api/core': path.resolve('./web-shims/tauri-core.ts'),
      '@tauri-apps/api/event': path.resolve('./web-shims/tauri-event.ts'),
      '@tauri-apps/api/window': path.resolve('./web-shims/tauri-window.ts'),
      '@tauri-apps/api/webviewWindow': path.resolve(
        './web-shims/tauri-webview-window.ts',
      ),
      '@tauri-apps/api/app': path.resolve('./web-shims/tauri-app.ts'),
      '@tauri-apps/api/path': path.resolve('./web-shims/tauri-path.ts'),
      '@tauri-apps/plugin-clipboard-manager': path.resolve(
        './web-shims/tauri-plugins.ts',
      ),
      '@tauri-apps/plugin-dialog': path.resolve('./web-shims/tauri-plugins.ts'),
      '@tauri-apps/plugin-fs': path.resolve('./web-shims/tauri-plugins.ts'),
      '@tauri-apps/plugin-http': path.resolve('./web-shims/tauri-plugins.ts'),
      '@tauri-apps/plugin-opener': path.resolve('./web-shims/tauri-plugins.ts'),
      '@tauri-apps/plugin-updater': path.resolve(
        './web-shims/tauri-plugins.ts',
      ),
    }

export default defineConfig({
  root: 'src',
  server: { host: '0.0.0.0', port: 3000, allowedHosts: true },
  plugins: [
    svgr(),
    react(),
    legacy({
      modernTargets: ['edge>=109', 'safari>=14'],
      renderLegacyChunks: false,
      // Auto-detected from the emitted bundle, dependencies included,
      // so post-Safari-14 APIs never depend on extending a manual list.
      modernPolyfills: true,
      additionalModernPolyfills: [
        path.resolve('./src/polyfills/matchMedia.js'),
        path.resolve('./src/polyfills/WeakRef.js'),
        path.resolve('./src/polyfills/RegExp.js'),
      ],
    }),
  ],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 4000,
  },
  resolve: {
    alias: {
      '@': path.resolve('./src'),
      '@root': path.resolve('.'),
      'monaco-editor/esm/vs/editor/editor.worker.js':
        'monaco-editor/editor/editor.worker',
      ...webShimAliases,
    },
  },
  define: {
    OS_PLATFORM: `"${process.platform}"`,
  },
})
