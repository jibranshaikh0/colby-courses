import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@reviews': fileURLToPath(new URL('../reviews', import.meta.url)),
    },
  },
  server: {
    fs: { allow: ['..'] },
  },
});
