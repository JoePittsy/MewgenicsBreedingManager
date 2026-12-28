import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { offlineFiles } from './scripts/vite/offlineFiles';

// The mod is built with the same address. Tests put their own relay here.
process.env.VITE_RELAY ??= readFileSync('../sync/relay-address.txt', 'utf8').trim();

export default defineConfig({
  // Relative paths let the same build run on GitHub Pages or any other folder.
  base: './',
  plugins: [react(), offlineFiles()],
  worker: { format: 'es' },
  build: {
    target: 'es2023',
    rolldownOptions: {
      input: { index: 'index.html', gameFiles: 'game-files.html', 'service-worker': 'src/offline/serviceWorker.ts' },
      output: {
        // Browsers check this address for a new version, so its name must stay the same.
        entryFileNames: ({ name }) => (name === 'service-worker' ? '[name].js' : 'assets/[name]-[hash].js'),
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'] },
});
