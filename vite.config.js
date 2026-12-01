import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the built bundle works from any host path
  // (GitHub Pages project pages, Netlify subpaths, a custom domain, ...).
  base: './',
  server: {
    host: true,
    port: 5173,
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1600,
  },
});
