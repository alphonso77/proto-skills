/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// Ports come from the repo root .env, like the API's, so changing one there is enough.
// In dev, /api, /health and /ready are proxied to the API so the browser sees one origin.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '../..', ['API_PORT', 'WEB_PORT']);
  const api = `http://localhost:${env.API_PORT || __API_PORT__}`;
  const port = Number(env.WEB_PORT || __WEB_PORT__);
  return {
    plugins: [react()],
    server: {
      port,
      strictPort: true,
      proxy: { '/api': api, '/health': api, '/ready': api },
    },
    preview: { port },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test-setup.ts'],
      include: ['src/**/*.test.tsx'],
    },
  };
});
