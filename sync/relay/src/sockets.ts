/** The PC that the game runs on, or a device that shows its cats. */
export type Side = 'pc' | 'device';

export const Close = {
  noSuchPin: 4404,
  pinRanOut: 4408,
  replaced: 4409,
  unpaired: 4410,
  tooBig: 4413,
  tooManyTries: 4429,
} as const;

/**
 * Answers a connection only to close it with a code. Websites can't see why a connection was refused, but they can see
 * why one was closed.
 */
export function refuse(code: number): Response {
  const { 0: client, 1: server } = new WebSocketPair();
  server.accept();
  server.close(code);
  return new Response(null, { status: 101, webSocket: client });
}

/** Lets a connection in. The object can sleep while it is quiet, which costs nothing. */
export function admit(state: DurableObjectState, side: Side): { socket: WebSocket; response: Response } {
  const { 0: client, 1: server } = new WebSocketPair();
  state.acceptWebSocket(server, [side]);
  return { socket: server, response: new Response(null, { status: 101, webSocket: client }) };
}

export function openSockets(state: DurableObjectState, side?: Side): WebSocket[] {
  return state.getWebSockets(side).filter((socket) => socket.readyState === WebSocket.OPEN);
}

export function sideOf(state: DurableObjectState, socket: WebSocket): Side {
  return state.getTags(socket)[0] as Side;
}
