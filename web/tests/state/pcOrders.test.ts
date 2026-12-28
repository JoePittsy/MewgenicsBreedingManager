import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Connection } from '../../src/live/pairing/connection';
import type { Bytes } from '../../src/live/pairing/sealing';
import { clearReport, hearAnswer, moveCatsOnPc, setLine, showCatOnPc, usePcOrders } from '../../src/state/pcOrders';

const room = { id: 'room', key: crypto.getRandomValues(new Uint8Array(32)) as Bytes };
const MOVES = [
  [51, 'Attic'],
  [52, 'Attic'],
] as const;

let sent = 0;
const connection = { send: () => void sent++ } as unknown as Connection;
const ids: string[] = [];

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
    ids.push(`id${ids.length}`);
    return ids.at(-1) as ReturnType<typeof crypto.randomUUID>;
  });
  sent = 0;
  setLine(connection, room);
  clearReport();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const newest = () => ids.at(-1) as string;

describe('asking things of the PC', () => {
  it('asks once, and tells how it went', async () => {
    await Promise.all([moveCatsOnPc(MOVES), moveCatsOnPc(MOVES)]);
    expect([sent, usePcOrders.getState().busy]).toEqual([1, 'moves']);
    hearAnswer({ id: 'of another device', result: 'done', moved: [], shown: [] });
    expect(usePcOrders.getState().busy).toBe('moves');
    hearAnswer({ id: newest(), result: 'done', moved: [[51, 'Attic']], shown: [] });
    expect(usePcOrders.getState()).toEqual({
      busy: null,
      report: { task: 'moves', done: 1, problem: '1 couldn’t be moved' },
    });
  });

  it('gives up on a mod that is too old to answer', async () => {
    await moveCatsOnPc(MOVES);
    vi.advanceTimersByTime(10_000);
    expect(usePcOrders.getState().report?.problem).toMatch(/need an update/);
    await moveCatsOnPc(MOVES);
    expect(sent).toBe(2);
    hearAnswer({ id: newest(), result: 'away', moved: [], shown: [] });
    expect(usePcOrders.getState().report?.problem).toMatch(/your house/);
  });

  it('stops when the connection drops', async () => {
    await moveCatsOnPc(MOVES);
    setLine(null, room);
    expect(usePcOrders.getState()).toMatchObject({ busy: null, report: { problem: 'Lost the connection to the game' } });
    await moveCatsOnPc(MOVES);
    expect(sent).toBe(1);
  });

  it('shows a cat, one request at a time', async () => {
    await showCatOnPc(51);
    await moveCatsOnPc(MOVES);
    expect([sent, usePcOrders.getState().busy]).toEqual([1, 51]);
    hearAnswer({ id: newest(), result: 'done', moved: [], shown: [51] });
    expect(usePcOrders.getState()).toEqual({ busy: null, report: { task: 51, done: 1, problem: null } });
    await showCatOnPc(52);
    hearAnswer({ id: newest(), result: 'done', moved: [], shown: [] });
    expect(usePcOrders.getState().report).toEqual({ task: 52, done: 0, problem: 'Not in the house right now' });
  });
});
