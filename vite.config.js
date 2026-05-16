import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: '/PulseFrame/',
  root: 'src',
  publicDir: '../public',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'src/index.html'),
        instructions: resolve(import.meta.dirname, 'src/instructions.html'),
      },
    },
  },
  server: {
    open: true,
  },
});
