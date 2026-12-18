import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createApiProxy } from './server/apiProxy.mjs'

/**
 * The dev and preview servers use the same proxy as production, so what a
 * developer exercises locally is the code path that ships. `BOOKING_API_ORIGIN`
 * points at the admin service — `npm run dev` in Backend/ serves it on :8080.
 */
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  const proxy = createApiProxy({ env })
  return {
    server: {
      fs: {
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/*.sqlite*']
      }
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'devotee-booking-proxy',
        configureServer(server) {
          server.middlewares.use(proxy)
        },
        configurePreviewServer(server) {
          server.middlewares.use(proxy)
        }
      }
    ]
  }
})
