import { type Bytes, Kind, open, seal } from './sealing';

/** A cat's key, and the room it goes to. */
export type CatMove = readonly [cat: number, room: string];
/** Without a room, the game opens its own view of the cat. */
export type Order = CatMove | readonly [cat: number];

/**
 * `done` means that every order had its turn. `away` is for when the house isn't open in the game, `late` for clocks that
 * differ too much, and `unsupported` for a version of the game that the mod doesn't know.
 */
export type Result = 'done' | 'away' | 'late' | 'unsupported';

export interface Answer {
  /** The id of the request that this answers, which can be another device's. */
  id: string;
  result: Result;
  moved: readonly CatMove[];
  /** Keys of the cats that the game showed. */
  shown: readonly number[];
}

export function sealOrders(key: Bytes, id: string, orders: readonly Order[]): Promise<Bytes> {
  const lines = [`${id} ${Date.now()}`, ...orders.map((order) => order.join(' '))];
  return seal(key, Kind.order, new TextEncoder().encode(lines.join('\n')));
}

export async function readAnswer(key: Bytes, sealed: Bytes): Promise<Answer> {
  const text = new TextDecoder().decode(await open(key, Kind.answer, sealed));
  const [[id = '', result] = [], ...cats] = text.split('\n').map((line) => line.split(' '));
  const withOutcome = (wanted: string) => cats.filter(([, outcome]) => outcome === wanted);
  return {
    id,
    result: result as Result,
    moved: withOutcome('moved').map(([cat, , room = '']) => [Number(cat), room] as const),
    shown: withOutcome('shown').map(([cat]) => Number(cat)),
  };
}
