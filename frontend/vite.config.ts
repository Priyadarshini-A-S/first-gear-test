import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// In development the SPA calls /api/* on the Vite server, which proxies to the
// Express backend (VITE_BACKEND_URL, default http://localhost:5000).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: {
        '/api': { target: env.VITE_BACKEND_URL || 'http://localhost:5000', changeOrigin: true },
      },
    },
    preview: {
      port: 4173,
      proxy: {
        '/api': { target: env.VITE_BACKEND_URL || 'http://localhost:5000', changeOrigin: true },
      },
    },
  };
});
