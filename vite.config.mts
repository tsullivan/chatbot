import { defineConfig } from 'vite';

export default defineConfig({
  // relative asset URLs, so dist/ works from any folder on any static host
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
