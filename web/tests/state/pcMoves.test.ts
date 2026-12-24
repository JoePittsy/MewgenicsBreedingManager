import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Connection } from '../../src/live/pairing/connection';
import type { Bytes } from '../../src/live/pairing/sealing';
import { clearReport, hearAnswer, moveCatsOnPc, setLine, usePcMoves } from '../../src/state/pcMoves';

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

describe('asking the PC to move cats', () => {
  it('asks once, and tells how it went', async () => {
    await Promise.all([moveCatsOnPc(MOVES), moveCatsOnPc(MOVES)]);
    expect([sent, usePcMoves.getState().isMoving]).toEqual([1, true]);
    hearAnswer({ id: 'of another device', result: 'done', moved: [] });
    expect(usePcMoves.getState().isMoving).toBe(true);
    hearAnswer({ id: newest(), result: 'done', moved: [[51, 'Attic']] });
    expect(usePcMoves.getState()).toEqual({ isMoving: false, report: { moved: 1, problem: '1 couldn’t be moved' } });
  });

  it('gives up on a mod that is too old to answer', async () => {
    await moveCatsOnPc(MOVES);
    vi.advanceTimersByTime(10_000);
    expect(usePcMoves.getState().report?.problem).toMatch(/version 0.2/);
    await moveCatsOnPc(MOVES);
    expect(sent).toBe(2);
    hearAnswer({ id: newest(), result: 'away', moved: [] });
    expect(usePcMoves.getState().report?.problem).toMatch(/your house/);
  });

  it('stops when the connection drops', async () => {
    await moveCatsOnPc(MOVES);
    setLine(null, room);
    expect(usePcMoves.getState()).toMatchObject({ isMoving: false, report: { problem: 'Lost the connection to the game' } });
    await moveCatsOnPc(MOVES);
    expect(sent).toBe(1);
  });
});
