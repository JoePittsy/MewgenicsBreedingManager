import { DurableObject } from 'cloudflare:workers';
import { admit, Close, openSockets, refuse, type Side, sideOf } from './sockets';

const DAY_MS = 24 * 60 * 60_000;
/** For how long a quiet room keeps its save, or that it was unpaired. */
const KEEP_MS = 30 * DAY_MS;
/** The most that can be stored as one value. A house of 4,000 cats takes half of it. */
const MAX_MESSAGE_BYTES = 2_000_000;
const MAX_DEVICES = 20;
/** The first byte of a sealed message that holds a save. */
const SAVE_KIND = 2;

/** Joins one PC to the devices that are paired with it, and keeps its newest save for them. */
export class Room extends DurableObject {
  constructor(state: DurableObjectState, env: Cloudflare.Env) {
    super(state, env);
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  override async fetch(request: Request): Promise<Response> {
    const side = request.url.split('/').at(-1) as Side;
    return side === 'pc' ? this.#admitPc() : this.#admitDevice();
  }

  #admitPc(): Response {
    // After a dropped connection, the old one can take a while to be noticed.
    for (const old of openSockets(this.ctx, 'pc')) old.close(Close.replaced);
    const { response } = admit(this.ctx, 'pc');
    this.#tellDevices('online');
    return response;
  }

  async #admitDevice(): Promise<Response> {
    if (openSockets(this.ctx, 'device').length >= MAX_DEVICES) return refuse(Close.tooManyTries);
    const stored = await this.ctx.storage.get<ArrayBuffer | true>(['save', 'isUnpaired']);
    const { socket, response } = admit(this.ctx, 'device');
    if (stored.has('isUnpaired')) {
      socket.send('unpaired');
      return response;
    }
    socket.send(openSockets(this.ctx, 'pc').length > 0 ? 'online' : 'offline');
    const save = stored.get('save') as ArrayBuffer | undefined;
    if (save) socket.send(save);
    return response;
  }

  #tellDevices(message: string | ArrayBuffer): void {
    for (const device of openSockets(this.ctx, 'device')) device.send(message);
  }

  override async webSocketMessage(from: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const isPc = sideOf(this.ctx, from) === 'pc';
    if (typeof message === 'string') {
      if (isPc && message === 'forget') await this.#forget();
      return;
    }
    if (message.byteLength > MAX_MESSAGE_BYTES) return from.close(Close.tooBig);
    if (!isPc) return openSockets(this.ctx, 'pc')[0]?.send(message);
    this.#tellDevices(message);
    if (new Uint8Array(message)[0] === SAVE_KIND) await this.#keep(message);
  }

  async #keep(save: ArrayBuffer): Promise<void> {
    await this.ctx.storage.put('save', save);
    const deleteAt = await this.ctx.storage.getAlarm();
    // Moving the date is a write of its own, so once a day will do.
    if ((deleteAt ?? 0) < Date.now() + KEEP_MS - DAY_MS) await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
  }

  /** Tells the devices, also those that are away now. Closing a connection can take seconds to get through. */
  async #forget(): Promise<void> {
    this.#tellDevices('unpaired');
    await this.ctx.storage.deleteAll();
    await this.ctx.storage.put('isUnpaired', true);
    await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
  }

  override webSocketClose(socket: WebSocket): void {
    const isLastPc = sideOf(this.ctx, socket) === 'pc' && openSockets(this.ctx, 'pc').every((other) => other === socket);
    if (isLastPc) this.#tellDevices('offline');
  }

  override async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}
