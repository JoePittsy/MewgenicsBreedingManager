import { create } from 'zustand';
import type { Connection } from '../live/pairing/connection';
import { type CatMove, type MoveAnswer, type MoveResult, sealMoves } from '../live/pairing/moveCats';
import type { Room } from '../live/pairing/pairWithPc';

/** Longer than the mod waits for the player to put a cat down. */
const ANSWER_WITHIN_MS = 8_000;
/** The mod moves one cat for every picture that the game draws. */
const EACH_CAT_MS = 50;

const NO_ANSWER = 'The game didn’t answer. This needs version 0.2 of the mod.';
const CUT_OFF = 'Lost the connection to the game';
const PROBLEMS: Record<Exclude<MoveResult, 'done'>, string> = {
  away: 'Open your house in the game and close any menus',
  late: 'The clocks of your PC and this device don’t match',
  unsupported: 'The mod doesn’t know this version of the game yet',
};

interface MovesState {
  isMoving: boolean;
  /** How the last request went, or null when there is nothing to say. */
  report: { moved: number; problem: string | null } | null;
}

const IDLE: MovesState = { isMoving: false, report: null };

/** Moving cats in the game that runs on the paired PC. */
export const usePcMoves = create<MovesState>(() => IDLE);

const { setState } = usePcMoves;

let line: { connection: Connection; room: Room } | null = null;
let asked: { id: string; count: number; timer: ReturnType<typeof setTimeout> } | null = null;

function finish(moved: number, problem: string | null): void {
  clearTimeout(asked?.timer);
  asked = null;
  setState({ isMoving: false, report: { moved, problem } });
}

/** Says how to reach the PC, or that there is no way to at the moment. */
export function setLine(connection: Connection | null, room: Room): void {
  line = connection && { connection, room };
  if (!line && asked) finish(0, CUT_OFF);
}

/** Forgets how the last request went. Done when a new save comes in. */
export function clearReport(): void {
  setState({ report: null });
}

export async function moveCatsOnPc(moves: readonly CatMove[]): Promise<void> {
  if (!line || asked) return;
  const { connection, room } = line;
  const id = crypto.randomUUID();
  const patience = ANSWER_WITHIN_MS + moves.length * EACH_CAT_MS;
  asked = { id, count: moves.length, timer: setTimeout(() => finish(0, NO_ANSWER), patience) };
  setState({ isMoving: true, report: null });
  connection.send(await sealMoves(room.key, id, moves));
}

/** Takes in an answer from the PC, which can also be to another device. */
export function hearAnswer({ id, result, moved }: MoveAnswer): void {
  if (id !== asked?.id) return;
  const left = asked.count - moved.length;
  if (result !== 'done') return finish(moved.length, PROBLEMS[result]);
  finish(moved.length, left > 0 ? `${left} couldn’t be moved` : null);
}
