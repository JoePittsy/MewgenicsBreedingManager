import type { Bytes } from './sealing';

/** Why the relay ended a connection. `sync/README.md` lists them all. */
export const Close = { noSuchPin: 4404, pinRanOut: 4408, unpaired: 4410, tooManyTries: 4429 } as const;

/** The code for a connection that we ended ourselves. */
const LEFT = 1000;

export class ConnectionClosed extends Error {
  readonly code: number;

  constructor(code: number) {
    super(`The relay closed the connection (${code})`);
    this.code = code;
  }
}

/** A connection to the relay whose messages can be waited for one by one. */
export interface Connection {
  /** The next message. Fails with `ConnectionClosed` once there are no more. */
  next(): Promise<string | Bytes>;
  send(message: string | Bytes): void;
  close(): void;
}

export async function connectTo(address: string): Promise<Connection> {
  const socket = new WebSocket(address);
  socket.binaryType = 'arraybuffer';
  const inbox: (string | Bytes)[] = [];
  let closed: ConnectionClosed | null = null;
  let wake = () => {};

  socket.onmessage = ({ data }: MessageEvent<string | ArrayBuffer>) => {
    inbox.push(typeof data === 'string' ? data : new Uint8Array(data));
    wake();
  };
  const end = (code: number) => {
    closed ??= new ConnectionClosed(code);
    wake();
  };
  const opened = new Promise<void>((resolve) => {
    socket.onopen = () => resolve();
    socket.onclose = ({ code }) => {
      end(code);
      resolve();
    };
  });
  const close = () => {
    socket.close();
    end(LEFT); // A dead connection can take a long time to say that it has closed.
  };
  const next = async () => {
    while (inbox.length === 0) {
      if (closed) throw closed;
      await new Promise<void>((resolve) => (wake = resolve));
    }
    return inbox.shift() as string | Bytes;
  };

  await opened;
  return { next, send: (message) => socket.send(message), close };
}
