import { type Connection, ConnectionClosed, connectTo } from './connection';
import { type Answer, isSignOfLife, readAnswer } from './orders';
import type { Room } from './pairWithPc';
import { onReturn, type Presence, watchPresence } from './presence';
import { type ReceivedSave, readReceivedSave } from './receivedSave';
import { type Bytes, Kind } from './sealing';

const FIRST_RETRY_MS = 1_000;
const LAST_RETRY_MS = 60_000;

export interface PcWatcher {
  onSave(save: ReceivedSave): void;
  /** Called when the game answers, and when it stops doing that or we lose the connection. */
  onPresence(isPlaying: boolean): void;
  /** Called when there is a connection to ask things over, and with null when it is gone. */
  onConnection(connection: Connection | null): void;
  /** Called when the PC has done something, for whichever device asked for that. */
  onAnswer(answer: Answer): void;
  /** Called when the PC has unpaired its devices. Nothing follows after this. */
  onUnpaired(): void;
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

/** Passes on a sealed message. Leaves out what only a newer version of this page would understand. */
async function passOn(sealed: Bytes, { key }: Room, watcher: PcWatcher, presence: Presence): Promise<void> {
  if (sealed[0] === Kind.save) watcher.onSave(await readReceivedSave(key, sealed));
  if (sealed[0] !== Kind.answer) return;
  const answer = await readAnswer(key, sealed);
  presence.answered();
  if (!isSignOfLife(answer)) watcher.onAnswer(answer);
}

/** Listens to one connection until it ends. Gives whether the PC has unpaired its devices. */
async function listen(connection: Connection, room: Room, watcher: PcWatcher): Promise<boolean> {
  const ended = new AbortController();
  const presence = watchPresence(connection, room, (isPlaying) => watcher.onPresence(isPlaying), ended.signal);
  watcher.onConnection(connection);
  try {
    for (;;) {
      const message = await connection.next();
      presence.heard();
      if (message === 'unpaired') return true;
      if (message === 'online' || message === 'offline') presence.told(message === 'online');
      else if (typeof message !== 'string') await passOn(message, room, watcher, presence);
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
