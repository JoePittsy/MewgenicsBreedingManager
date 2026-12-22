import { attraction } from '../../genetics/attraction';
import type { Cat } from '../../model/cat';

const NO_COMFORT = -10;

/** How attracted each cat is to each other one, by row and then column. Cats that can't breed tonight have only zeros. */
export interface AttractionTable {
  size: number;
  values: Float64Array;
  /** Working space for each cat, used again for every room to save time. */
  scale: Float64Array;
  moves: Float64Array;
  asked: Float64Array;
  isFree: Float64Array;
  freeLiking: Float64Array;
}

export function makeAttractionTable(cats: readonly Cat[], isGrown: (cat: Cat) => boolean): AttractionTable {
  const size = cats.length;
  const values = new Float64Array(size * size);
  cats.forEach((a, row) => {
    if (!isGrown(a)) return;
    cats.forEach((b, column) => {
      if (row !== column && isGrown(b)) values[row * size + column] = attraction(a, b);
    });
  });
  const makeSpace = () => new Float64Array(size);
  const [scale, moves, asked] = [makeSpace(), makeSpace(), makeSpace()];
  return { size, values, scale, moves, asked, isFree: makeSpace(), freeLiking: makeSpace() };
}

/** Called once for every two cats that may breed, with the chance that they do so tonight. `a` is the higher one. */
type OnPair = (a: number, b: number, chance: number) => void;

/** Fills in how often each cat makes a move, how often it is asked, and how likely it is to be free at half-time. */
function addUpMoves(cats: readonly number[], table: AttractionTable, eagerness: number): void {
  const { size, values, scale, moves, asked, isFree } = table;
  for (const cat of cats) moves[cat] = asked[cat] = 0;
  for (const a of cats) {
    let sum = 0;
    for (const b of cats) sum += values[a * size + b] as number;
    scale[a] = sum > 0 ? 1 / sum : 0;
    if (sum === 0) continue;
    for (const b of cats) {
      const liking = values[a * size + b] as number;
      const move = (liking / sum) * Math.min(liking * eagerness, 1);
      moves[a] = (moves[a] as number) + move;
      asked[b] = (asked[b] as number) + move;
    }
  }
  for (const cat of cats) isFree[cat] = Math.exp(-((moves[cat] as number) + (asked[cat] as number)) / 2);
}

/** Adds up how attracted each cat is to the roommates that are likely to be free at half-time. */
function addUpFree(cats: readonly number[], { size, values, isFree, freeLiking }: AttractionTable): void {
  for (const a of cats) {
    let sum = 0;
    for (const b of cats) sum += (values[a * size + b] as number) * (isFree[b] as number);
    freeLiking[a] = sum;
  }
}

/** The chance that two cats breed because `a` asks `b`, if no other cat gets in between. */
function chanceIfAsked(a: number, b: number, table: AttractionTable, eagerness: number): number {
  const { size, values, moves, isFree, freeLiking } = table;
  const liking = values[a * size + b] as number;
  if (liking === 0) return 0;
  const roll = Math.min(liking * eagerness, 1);
  const toOthers = (freeLiking[a] as number) - liking * (isFree[b] as number);
  return (liking / (liking + toOthers)) * roll * roll * (1 - (moves[b] as number) / 2);
}

/**
 * Estimates which cats in a room breed tonight, for comparing very many layouts. `simulateNights` has the exact rules.
 * It supposes that every cat gets its turn halfway through the night, and that what the others do is independent.
 */
export function forEachMatch(cats: readonly number[], table: AttractionTable, comfort: number, onPair: OnPair): void {
  if (comfort <= NO_COMFORT || cats.length < 2) return;
  const { size, values, scale, asked } = table;
  const eagerness = Math.sqrt(1 + 0.1 * comfort);
  addUpMoves(cats, table, eagerness);
  addUpFree(cats, table);
  for (const a of cats) {
    for (const b of cats) {
      if (b >= a) continue;
      const chance = chanceIfAsked(a, b, table, eagerness) + chanceIfAsked(b, a, table, eagerness);
      if (chance === 0) continue;
      // What others ask of the two. Their own meeting must not count against them.
      const [likesB, likesA] = [values[a * size + b] as number, values[b * size + a] as number];
      const own =
        likesB * (scale[a] as number) * Math.min(likesB * eagerness, 1) +
        likesA * (scale[b] as number) * Math.min(likesA * eagerness, 1);
      onPair(a, b, chance * Math.exp(-((asked[a] as number) + (asked[b] as number) - own) / 2));
    }
  }
}
