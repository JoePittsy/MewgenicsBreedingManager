import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Connection } from '../../src/live/pairing/connection';
import { type Presence, watchPresence } from '../../src/live/pairing/presence';
import { type Bytes, Kind, open } from '../../src/live/pairing/sealing';

const SECOND = 1_000;
const room = { id: 'room', key: crypto.getRandomValues(new Uint8Array(32)) as Bytes };
const page = Object.assign(new EventTarget(), { hidden: false });

let ended: AbortController;
let presence: Presence;
let questions: Bytes[];
let isClosed: boolean;
/** Whether the game was there, each time that we were told. */
let told: boolean[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.stubGlobal('document', page);
  [ended, questions, isClosed, told, page.hidden] = [new AbortController(), [], false, [], false];
  const connection = {
    send: (message: string | Bytes) => (typeof message === 'string' ? presence.heard() : questions.push(message)),
    close: () => (isClosed = true),
  } as unknown as Connection;
  presence = watchPresence(connection, room, (isPlaying) => told.push(isPlaying), ended.signal);
});

afterEach(() => {
  ended.abort();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Locking a message takes real time, which the pretend clock knows nothing of. */
const LOCKING_MS = 30;

async function questionsAfter(ms: number): Promise<number> {
  await vi.advanceTimersByTimeAsync(ms);
  const start = performance.now();
  while (performance.now() - start < LOCKING_MS) await new Promise((resolve) => setImmediate(resolve));
  return questions.length;
}

function comeBackAfter(ms: number): Promise<number> {
  page.hidden = true;
  vi.advanceTimersByTime(ms);
  page.hidden = false;
  page.dispatchEvent(new Event('visibilitychange'));
  return questionsAfter(0);
}

it('takes the word of the game, not that of the relay', async () => {
  presence.told(true);
  await vi.waitUntil(() => questions.length === 1);
  expect(told).toEqual([]);
  presence.answered();
  expect(told).toEqual([true]);
  const question = new TextDecoder().decode(await open(room.key, Kind.order, questions[0] as Bytes));
  expect(question).toMatch(/^there-\S+ 0$/);
});

it('notices when a PC goes quiet, and when it is back', async () => {
  presence.told(true);
  presence.answered();
  await questionsAfter(45 * SECOND);
  await questionsAfter(10 * SECOND);
  expect(told).toEqual([true, false]);
  expect(isClosed).toBe(false);
  presence.answered();
  expect(told.at(-1)).toBe(true);
});

it('believes the relay when the game stops, and asks nothing until it is back', async () => {
  presence.told(true);
  presence.answered();
  presence.told(false);
  expect(told).toEqual([true, false]);
  const before = await questionsAfter(0);
  expect(await questionsAfter(100 * SECOND)).toBe(before);
});

it('leaves the game alone while nobody looks, and asks again when they do', async () => {
  presence.told(true);
  await vi.waitUntil(() => questions.length === 1);
  presence.answered();
  expect(await comeBackAfter(20 * SECOND)).toBe(2);
  expect(told).toEqual([true]);
  presence.answered();
  await comeBackAfter(200 * SECOND);
  expect(told.at(-1)).toBe(false);
  expect(questions).toHaveLength(3);
});

it('says nothing more once the connection has ended', async () => {
  presence.told(true);
  ended.abort();
  await questionsAfter(100 * SECOND);
  expect(told).toEqual([]);
});
