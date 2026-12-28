import { unstable_startWorker } from 'wrangler';

/**
 * Runs the relay on this computer, or uses the one in `RELAY_TO_TEST` that is already online. `address` has no slash at the
 * end.
 */
export async function startRelay() {
  const online = process.env.RELAY_TO_TEST?.trim();
  if (online) return { address: online, stop: async () => {} };
  const worker = await unstable_startWorker({
    config: 'wrangler.jsonc',
    dev: { server: { port: 0 }, logLevel: 'error', persist: false },
  });
  const { host } = await worker.url;
  return { address: `ws://${host}`, stop: () => worker.dispose() };
}
