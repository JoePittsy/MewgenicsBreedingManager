import { readdirSync } from 'node:fs';
import type { Plugin } from 'vite';

const WORKER = 'service-worker.js';

/** Tells the service worker which files the site has, so it can keep them for offline use. */
export function offlineFiles(): Plugin {
  let publicFiles: string[] = [];
  return {
    name: 'offline-files',
    apply: 'build',
    enforce: 'post',
    configResolved({ publicDir }) {
      publicFiles = readdirSync(publicDir);
    },
    generateBundle(_options, bundle) {
      const worker = bundle[WORKER];
      if (worker?.type !== 'chunk') throw new Error(`The build has no ${WORKER}`);
      const files = [...Object.keys(bundle).filter((file) => file !== WORKER), ...publicFiles];
      worker.code = worker.code.replaceAll('BUILD_FILES', JSON.stringify(files));
    },
  };
}
