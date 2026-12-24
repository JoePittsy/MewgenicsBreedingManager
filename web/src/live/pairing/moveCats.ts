import { type Bytes, Kind, open, seal } from './sealing';

/** A cat's key, and the room it goes to. */
export type CatMove = readonly [cat: number, room: string];

/**
 * `done` means that every cat had its turn. `away` is for when the house isn't open in the game, `late` for clocks that differ
 * too much, and `unsupported` for a version of the game that the mod doesn't know.
 */
export type MoveResult = 'done' | 'away' | 'late' | 'unsupported';

export interface MoveAnswer {
  /** The id of the request that this answers, which can be another device's. */
  id: string;
  result: MoveResult;
  moved: readonly CatMove[];
}

export function sealMoves(key: Bytes, id: string, moves: readonly CatMove[]): Promise<Bytes> {
  const lines = [`${id} ${Date.now()}`, ...moves.map(([cat, room]) => `${cat} ${room}`)];
  return seal(key, Kind.move, new TextEncoder().encode(lines.join('\n')));
}

export async function readMoveAnswer(key: Bytes, sealed: Bytes): Promise<MoveAnswer> {
  const text = new TextDecoder().decode(await open(key, Kind.moved, sealed));
  const [[id = '', result] = [], ...cats] = text.split('\n').map((line) => line.split(' '));
  const moved = cats.filter(([, outcome]) => outcome === 'moved').map(([cat, , room = '']) => [Number(cat), room] as const);
  return { id, result: result as MoveResult, moved };
}
