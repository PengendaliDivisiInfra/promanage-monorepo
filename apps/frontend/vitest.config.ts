import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    environment: 'node',
    alias: {
      '@': path.resolve(__dirname, './'),
    },
    // PERBAIKAN: Kecualikan folder tests (khusus Playwright) dan node_modules
    exclude: ['**/node_modules/**', '**/dist/**', 'tests/**'],
  },
});