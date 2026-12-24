/** A connection to the relay that remembers what it was sent, so tests can wait for it in order. */
export class Client {
  readonly #socket: WebSocket;
  readonly #inbox: (string | Uint8Array)[] = [];
  #wake = () => {};
  readonly closed: Promise<number>;
  readonly opened: Promise<unknown>;

  constructor(address: string) {
    this.#socket = new WebSocket(address);
    this.#socket.binaryType = 'arraybuffer';
    this.#socket.onmessage = ({ data }: MessageEvent<string | ArrayBuffer>) => {
      this.#inbox.push(typeof data === 'string' ? data : new Uint8Array(data));
      this.#wake();
    };
    this.closed = new Promise((resolve) => {
      this.#socket.onclose = ({ code }) => resolve(code);
    });
    this.opened = new Promise((resolve) => {
      this.#socket.onopen = resolve;
    });
  }

  /** Waits for the next message, and gives up after a second. */
  async next(): Promise<string | Uint8Array> {
    if (this.#inbox.length === 0) {
      await new Promise<void>((resolve, reject) => {
        this.#wake = resolve;
        setTimeout(() => reject(new Error('No message came')), 1_000);
      });
    }
    return this.#inbox.shift() as string | Uint8Array;
  }

  /** Waits a moment to be sure that nothing more was sent. */
  async rest(): Promise<(string | Uint8Array)[]> {
    await new Promise((resolve) => setTimeout(resolve, 150));
    return this.#inbox;
  }

  send(message: string | Uint8Array<ArrayBuffer>): void {
    this.#socket.send(message);
  }

  leave(): void {
    this.#socket.close();
  }
}
