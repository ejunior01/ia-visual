import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  // React num arquivo próprio: muda pouco entre versões do curso, então o navegador reaproveita do cache
  build: { rollupOptions: { output: { manualChunks: { react: ['react', 'react-dom', 'react-dom/client'] } } } },
  test: { globals: true, environment: 'node', include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'] },
} as any);
