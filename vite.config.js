import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiPort = Number(process.env.PORT || env.PORT) || 3001;
  const pagesBuild = (process.env.VITE_GITHUB_PAGES || env.VITE_GITHUB_PAGES) === 'true';

  return {
    base: pagesBuild ? '/MobinaSite/' : '/',
    plugins: [react()],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('/node_modules/katex/')) return 'math';
            if (id.includes('/node_modules/highlight.js/')) return 'highlight';
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      allowedHosts: true,
      proxy: { '/api': { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false } },
    },
  };
});
