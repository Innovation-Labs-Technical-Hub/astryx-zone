import react from '@vitejs/plugin-react';
import {defineConfig} from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // Only the gallery's own page: the built documentation site has pages too.
  optimizeDeps: {entries: ['index.html']},
  server: {port: 5173, strictPort: true},
  preview: {port: 4173, strictPort: true},
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
    testTimeout: 30000,
  },
});
