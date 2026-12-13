import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ mode }) => {
  // Read here in Node only. Without the VITE_ prefix it never reaches the browser bundle (F-115).
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss()],
    server: {
      // Bound to every interface so the sandbox can publish the port to the host.
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      // The app calls /api on its own address, as on Vercel (decision 128). The backend runs on
      // the host, so in the sandbox the target is http://host.docker.internal:8000.
      proxy: {
        '/api': { target: env.API_PROXY_TARGET || 'http://localhost:8000', changeOrigin: true },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      // Half the cores, on any machine or CI: with one worker per core, a busy host made the
      // slowest tests pass Vitest's 5-second limit, which stays as it is (F-318).
      maxWorkers: '50%',
    },
  }
})
