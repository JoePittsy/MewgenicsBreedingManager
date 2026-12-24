import type { Connection } from './connection';
import { sealQuestion } from './orders';
import type { Room } from './pairWithPc';

const CHECK_EVERY_MS = 45_000;
const ANSWER_WITHIN_MS = 10_000;

const isHidden = () => globalThis.document?.hidden ?? false;

/** Calls `action` whenever the player comes back to the page. */
export function onReturn(action: () => void, signal: AbortSignal): void {
  const check = () => {
    if (!isHidden()) action();
  };
  globalThis.document?.addEventListener('visibilitychange', check, { signal });
}

/** What came in over a connection. */
export interface Presence {
  /** Anything at all. */
  heard(): void;
  /** What the relay says about the PC. */
  told(isOnline: boolean): void;
  /** An answer from the game, whoever asked. */
  answered(): void;
}

/**
 * Finds out whether the game is there, by asking it. The relay only says who is connected, and a PC that went to sleep can
 * look connected for a long time. Also closes a connection that is dead itself, as phones can leave one while the page is
 * hidden.
 */
export function watchPresence(
  connection: Connection,
  { key }: Room,
  onPresence: (isPlaying: boolean) => void,
  signal: AbortSignal,
): Presence {
  let isOnline = false;
  let lastHeard = Date.now();
  let lastAnswer = 0;

  const check = async () => {
    const asked = Date.now();
    const isAsking = isOnline && !isHidden();
    setTimeout(() => {
      if (signal.aborted) return;
      if (lastHeard < asked) connection.close();
      else if (isAsking && lastAnswer < asked) onPresence(false);
    }, ANSWER_WITHIN_MS);
    connection.send('ping');
    if (isAsking) connection.send(await sealQuestion(key));
  };
  const comeBack = () => {
    if (Date.now() - lastAnswer > CHECK_EVERY_MS + ANSWER_WITHIN_MS) onPresence(false);
    void check();
  };
  const timer = setInterval(() => void check(), CHECK_EVERY_MS);
  signal.addEventListener('abort', () => clearInterval(timer));
  onReturn(comeBack, signal);
  globalThis.addEventListener?.('offline', () => connection.close(), { signal });

  return {
    heard: () => void (lastHeard = Date.now()),
    told: (online) => {
      isOnline = online;
      if (online) void check();
      else onPresence(false);
    },
    answered: () => {
      lastAnswer = Date.now();
      onPresence(true);
    },
  };
}
