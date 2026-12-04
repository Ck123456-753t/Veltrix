import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: process.cwd(),
  server: {
    host: '0.0.0.0',
    fs: { allow: [resolve(process.cwd(), '..', '..')] }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true
  }
});