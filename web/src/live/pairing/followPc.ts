import { type Connection, ConnectionClosed, connectTo } from './connection';
import { type MoveAnswer, readMoveAnswer } from './moveCats';
import type { Room } from './pairWithPc';
import { type ReceivedSave, readReceivedSave } from './receivedSave';
import { type Bytes, Kind } from './sealing';

const PING_EVERY_MS = 45_000;
const ANSWER_WITHIN_MS = 10_000;
const FIRST_RETRY_MS = 1_000;
const LAST_RETRY_MS = 60_000;

export interface PcWatcher {
  onSave(save: ReceivedSave): void;
  /** Called when the game starts or stops, and when we lose the connection. */
  onPresence(isPlaying: boolean): void;
  /** Called when there is a connection to ask things over, and with null when it is gone. */
  onConnection(connection: Connection | null): void;
  /** Called when the PC has moved cats, for whichever device asked for that. */
  onMoved(answer: MoveAnswer): void;
  /** Called when the PC has unpaired its devices. Nothing follows after this. */
  onUnpaired(): void;
}

/** Calls `action` whenever the player comes back to the page. */
function onReturn(action: () => void, signal: AbortSignal): void {
  const check = () => {
    if (!document.hidden) action();
  };
  globalThis.document?.addEventListener('visibilitychange', check, { signal });
}

/** Waits for a while, or until the player comes back to the page. */
function rest(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const done = new AbortController();
    const finish = () => {
      clearTimeout(timer);
      done.abort();
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish, { signal: done.signal });
    globalThis.addEventListener?.('online', finish, { signal: done.signal });
    onReturn(finish, done.signal);
  });
}

/** Closes a connection that no longer answers. Phones can leave one dead without saying so while the page is hidden. */
function keepAlive(connection: Connection, signal: AbortSignal): { heard(): void } {
  let lastHeard = Date.now();
  const ping = () => {
    const asked = Date.now();
    connection.send('ping');
    setTimeout(() => {
      if (lastHeard < asked) connection.close();
    }, ANSWER_WITHIN_MS);
  };
  const timer = setInterval(ping, PING_EVERY_MS);
  signal.addEventListener('abort', () => clearInterval(timer));
  onReturn(ping, signal);
  return { heard: () => void (lastHeard = Date.now()) };
}

/** Passes on a sealed message. Leaves out what only a newer version of this page would understand. */
async function passOn(sealed: Bytes, { key }: Room, watcher: PcWatcher): Promise<void> {
  if (sealed[0] === Kind.save) watcher.onSave(await readReceivedSave(key, sealed));
  if (sealed[0] === Kind.moved) watcher.onMoved(await readMoveAnswer(key, sealed));
}

/** Listens to one connection until it ends. Gives whether the PC has unpaired its devices. */
async function listen(connection: Connection, room: Room, watcher: PcWatcher): Promise<boolean> {
  const ended = new AbortController();
  const { heard } = keepAlive(connection, ended.signal);
  watcher.onConnection(connection);
  try {
    for (;;) {
      const message = await connection.next();
      heard();
      if (message === 'unpaired') return true;
      if (message === 'online' || message === 'offline') watcher.onPresence(message === 'online');
      else if (typeof message !== 'string') await passOn(message, room, watcher);
    }
  } catch (error) {
    if (error instanceof ConnectionClosed) return false;
    throw error;
  } finally {
    ended.abort();
    watcher.onConnection(null);
  }
}

/** Follows a paired PC until `signal` is aborted, and connects again whenever that is needed. */
export async function followPc(relay: string, room: Room, watcher: PcWatcher, signal: AbortSignal): Promise<void> {
  let retry = FIRST_RETRY_MS;
  while (!signal.aborted) {
    const connection = await connectTo(`${relay}/room/${room.id}/device`);
    const started = Date.now();
    const close = () => connection.close();
    signal.addEventListener('abort', close);
    if (signal.aborted) close();
    const isUnpaired = await listen(connection, room, watcher).catch(() => false);
    signal.removeEventListener('abort', close);
    if (signal.aborted) return;
    close();
    watcher.onPresence(false);
    if (isUnpaired) return watcher.onUnpaired();
    retry = Date.now() - started > LAST_RETRY_MS ? FIRST_RETRY_MS : Math.min(retry * 2, LAST_RETRY_MS);
    await rest(retry, signal);
  }
}
