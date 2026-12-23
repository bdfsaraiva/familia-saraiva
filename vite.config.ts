import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Relative paths keep the build working under any GitHub Pages project URL.
  base: './',
  plugins: [react()],
  test: { include: ['tests/**/*.test.ts'] },
});
