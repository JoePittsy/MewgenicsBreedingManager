import { Close, refuse } from './sockets';

export { PairingDesk } from './pairingDesk';
export { Room } from './room';

interface Env {
  DESKS: DurableObjectNamespace;
  ROOMS: DurableObjectNamespace;
  PAIR_LIMIT: RateLimit;
  ROOM_LIMIT: RateLimit;
}

const PAIR = /^\/pair\/(\d{6})\/(pc|device)$/;
const ROOM = /^\/room\/([0-9a-f]{32})\/(pc|device)$/;

/** Who is connecting. One home or phone can use any address that starts with the same half of an IPv6 address. */
function callerOf(request: Request): string {
  const address = request.headers.get('CF-Connecting-IP') ?? '';
  return address.includes(':') ? address.split(':').slice(0, 4).join(':') : address;
}

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const [pin, room] = [PAIR.exec(pathname)?.[1], ROOM.exec(pathname)?.[1]];
    if (!pin && !room) return new Response('Mewgenics live sync', { status: pathname === '/' ? 200 : 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Not a WebSocket', { status: 426 });

    const { success } = await (pin ? env.PAIR_LIMIT : env.ROOM_LIMIT).limit({ key: callerOf(request) });
    if (!success) return refuse(Close.tooManyTries);
    return pin ? env.DESKS.getByName(pin).fetch(request) : env.ROOMS.getByName(room as string).fetch(request);
  },
} satisfies ExportedHandler<Env>;
