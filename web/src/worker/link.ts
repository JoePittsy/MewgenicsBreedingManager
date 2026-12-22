/** What a worker can be asked for: for each job, what it needs and what it gives back. */
export type JobList<Jobs> = { [K in keyof Jobs]: { input: unknown; result: unknown } };

export type Request<Jobs extends JobList<Jobs>> = {
  [K in keyof Jobs]: { id: number; job: K; input: Jobs[K]['input'] };
}[keyof Jobs];

type Reply = { id: number; result: unknown } | { id: number; error: string };

interface Waiting {
  resolve(result: unknown): void;
  reject(error: Error): void;
}

/** Page side: starts the worker when it is first needed, and hands each reply to whoever asked. */
export function linkWorker<Jobs extends JobList<Jobs>>(create: () => Worker) {
  const waiting = new Map<number, Waiting>();
  let worker: Worker | undefined;
  let nextId = 0;

  function start(): Worker {
    const started = create();
    started.onmessage = ({ data }: MessageEvent<Reply>) => {
      const request = waiting.get(data.id);
      waiting.delete(data.id);
      if ('error' in data) request?.reject(new Error(data.error));
      else request?.resolve(data.result);
    };
    started.onerror = () => {
      for (const { reject } of waiting.values()) reject(new Error('Part of this page stopped unexpectedly'));
      waiting.clear();
      worker = undefined; // The next request starts a new one.
    };
    return started;
  }

  return <K extends keyof Jobs>(job: K, input: Jobs[K]['input'], transfer: Transferable[] = []): Promise<Jobs[K]['result']> => {
    worker ??= start();
    const id = nextId++;
    const reply = new Promise<unknown>((resolve, reject) => waiting.set(id, { resolve, reject }));
    worker.postMessage({ id, job, input }, transfer);
    return reply;
  };
}

/** Worker side: answers requests with what `work` returns. `transfer` lists what to hand over instead of copying. */
export function answerWith<Jobs extends JobList<Jobs>>(
  work: (request: Request<Jobs>) => unknown,
  transfer: (result: unknown) => Transferable[] = () => [],
): void {
  self.onmessage = async ({ data }: MessageEvent<Request<Jobs>>) => {
    const { id } = data;
    try {
      const result = await work(data);
      self.postMessage({ id, result } satisfies Reply, { transfer: transfer(result) });
    } catch (error) {
      self.postMessage({ id, error: error instanceof Error ? error.message : String(error) } satisfies Reply);
    }
  };
}
