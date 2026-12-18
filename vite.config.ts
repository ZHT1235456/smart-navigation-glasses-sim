import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { localChat } from './scripts/npc-dev.ts'

export default defineConfig({
  plugins: [
    react(),
    localChat(),
    {
      name: 'local-speech-assets',
      configurePreviewServer(server) {
        // Avoid re-compressing a large int8 network in JS on every local preview.
        server.middlewares.use((req, _res, next) => {
          if (req.url?.startsWith('/speech/') && req.url.endsWith('.onnx'))
            req.headers['accept-encoding'] = 'identity'
          next()
        })
      },
    },
  ],
  clearScreen: false,
  worker: { format: 'es' },
  optimizeDeps: { entries: ['index.html'], exclude: ['@sherpaw/asr', '@sherpaw/vad'] },
  server: {
    host: '127.0.0.1',
    port: 1420,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**', '**/.tmp/**', '**/发布版/**', '**/test-results/**', '**/docs/**'] },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 850,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'handwriting', test: /[\\/]scene[\\/]penmanship\.json$/ },
            { name: 'lettering', test: /[\\/]scene[\\/]lettering\.json$/ },
            { name: 'three', test: /node_modules[\\/]three[\\/]/ },
            { name: 'ui', test: /node_modules[\\/](react|react-dom|scheduler|lucide-react)[\\/]/ },
          ],
        },
      },
    },
  },
})
