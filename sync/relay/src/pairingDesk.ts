import { DurableObject } from 'cloudflare:workers';
import { admit, Close, openSockets, refuse, type Side, sideOf } from './sockets';

const PIN_LASTS_MS = 5 * 60_000;
/** Pairing only needs a public key and a few more bytes. */
const MAX_MESSAGE_BYTES = 1_000;

/** Introduces a PC to one device. There is one desk for each PIN. */
export class PairingDesk extends DurableObject {
  override async fetch(request: Request): Promise<Response> {
    const side = request.url.split('/').at(-1) as Side;
    if (side === 'pc') return this.#wait();
    const isWaiting = openSockets(this.ctx, 'pc').length > 0 && openSockets(this.ctx, 'device').length === 0;
    return isWaiting ? admit(this.ctx, 'device').response : refuse(Close.noSuchPin);
  }

  async #wait(): Promise<Response> {
    if (openSockets(this.ctx).length > 0) return refuse(Close.replaced);
    await this.ctx.storage.setAlarm(Date.now() + PIN_LASTS_MS);
    const { socket, response } = admit(this.ctx, 'pc');
    socket.send('ready');
    return response;
  }

  #closeAll(code: number): void {
    for (const socket of openSockets(this.ctx)) socket.close(code);
  }

  override webSocketMessage(from: WebSocket, message: string | ArrayBuffer): void {
    if (typeof message === 'string' || message.byteLength > MAX_MESSAGE_BYTES) return this.#closeAll(Close.tooBig);
    const other = sideOf(this.ctx, from) === 'pc' ? 'device' : 'pc';
    for (const socket of openSockets(this.ctx, other)) socket.send(message);
  }

  /** Whoever leaves, the PIN has been used. */
  override async webSocketClose(): Promise<void> {
    this.#closeAll(Close.noSuchPin);
    await this.ctx.storage.deleteAll();
  }

  override alarm(): void {
    this.#closeAll(Close.pinRanOut);
  }
}
