import { unstable_startWorker } from 'wrangler';

/** Runs the relay on this computer. `address` starts with `ws://` and has no slash at the end. */
export async function startRelay() {
  const worker = await unstable_startWorker({
    config: 'wrangler.jsonc',
    dev: { server: { port: 0 }, logLevel: 'error', persist: false },
  });
  const { host } = await worker.url;
  return { address: `ws://${host}`, stop: () => worker.dispose() };
}
