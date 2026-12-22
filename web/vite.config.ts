import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths let the same build run on GitHub Pages or any other folder.
  base: './',
  plugins: [react()],
  worker: { format: 'es' },
  build: { target: 'es2023', rolldownOptions: { input: ['index.html', 'game-files.html'] } },
  test: { include: ['tests/**/*.test.ts'] },
});
