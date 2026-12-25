import { isAgeless } from '../../cats/age';
import { familyOf } from '../../family/family';
import type { RoomSummary } from '../../house/roomStats';
import type { Cat } from '../../model/cat';
import type { RoomId } from '../../model/rooms';
import type { Save } from '../../model/save';
import { findPossiblePairs, type PossiblePair, worthOfKittens } from './kittenWorth';
import { type AttractionTable, makeAttractionTable } from './nightOdds';
import { chooseUses, type PlanWishes, type RoomChoice } from './setup';

export interface RoomModel extends RoomChoice {
  id: RoomId;
  /** Before crowding. */
  comfort: number;
  stimulation: number;
  mutation: number;
  health: number;
  /** Cats that never age. They can't breed but improve the room, so they are placed before the rest. */
  ageless: readonly Cat[];
  /** What a kitten of each two cats is worth here, laid out like the attraction table. */
  worth: Float64Array;
}

/** The house as plain numbers, so that a search can try very many layouts. Cats and rooms are given by position. */
export interface HouseModel {
  /** Every cat that the plan may move. */
  cats: readonly Cat[];
  isGrown: readonly boolean[];
  rooms: readonly RoomModel[];
  /** Where each cat lives now. */
  home: Int32Array;
  /** The cat that each cat should share a room with, or -1. */
  partner: Int32Array;
  /** The two cats to breed next, or none. */
  nextPair: readonly number[];
  /** The cat that each cat hates, or -1. */
  enemy: Int32Array;
  attraction: AttractionTable;
  pairs: readonly PossiblePair[];
}

function placeAgeless(rooms: RoomModel[], cats: readonly Cat[]): void {
  if (cats.length === 0) return;
  const nurseries = rooms.filter(({ use }) => use !== 'spare');
  const [best] = [...(nurseries.length > 0 ? nurseries : rooms)].sort((x, y) => y.stimulation - x.stimulation);
  if (!best) return;
  best.ageless = cats;
  best.comfort += cats.length;
  best.stimulation += cats.length;
}

function modelRooms(summaries: readonly RoomSummary[], cats: readonly Cat[], wishes: PlanWishes): RoomModel[] {
  const uses = chooseUses(summaries, wishes.setup);
  return summaries.flatMap(({ room, stats, crowding }) => {
    const choice = uses.get(room as RoomId);
    if (room === '' || !choice || choice.use === 'leave') return [];
    // Leave out what cats that never age add to the room they are in now.
    const bonus = cats.filter((cat) => cat.room === room && isAgeless(cat)).length;
    return [{
      ...choice,
      ...stats,
      id: room,
      comfort: stats.comfort + crowding - bonus,
      stimulation: stats.stimulation - bonus,
      ageless: [],
      worth: new Float64Array(0),
    }];
  });
}

/** Lays out one number for each pair as a table with a row and a column for every cat. */
function toTable(pairs: readonly PossiblePair[], values: Float64Array, size: number): Float64Array {
  const table = new Float64Array(size * size);
  pairs.forEach(({ first, second }, i) => {
    table[first * size + second] = table[second * size + first] = values[i] as number;
  });
  return table;
}

/** Finds who should share a room: the two to breed next, and cats that love each other if the player wants that. */
function findPartners(cats: readonly Cat[], nextPair: readonly number[], keepsCouples: boolean): Int32Array {
  const [first = -1, second = -1] = nextPair;
  return Int32Array.from(cats, ({ key, loverKey }, i) => {
    if (i === first) return second;
    if (i === second) return first;
    const lover = keepsCouples && loverKey !== null ? cats.findIndex((cat) => cat.key === loverKey) : -1;
    return cats[lover]?.loverKey === key && !nextPair.includes(lover) ? lover : -1;
  });
}

export function modelHouse(save: Save, summaries: readonly RoomSummary[], wishes: PlanWishes): HouseModel {
  const residents = save.cats.filter((cat) => cat.status === 'house');
  const rooms = modelRooms(summaries, residents, wishes);
  const included = residents.filter((cat) => !wishes.leaving.has(cat.key) && rooms.some(({ id }) => id === cat.room));
  placeAgeless(rooms, included.filter(isAgeless));
  const cats = included.filter((cat) => !isAgeless(cat));
  const isGrown = cats.map((cat) => !cat.isKitten);
  const grown = new Set(cats.filter((_, i) => isGrown[i]));
  const positions = new Map(cats.map((cat, i) => [cat.key, i]));
  const positionOf = (key: number | null) => positions.get(key ?? -1) ?? -1;
  const found = wishes.pair.map(positionOf);
  const nextPair = found.includes(-1) ? [] : found;
  const pairs = findPossiblePairs(cats, familyOf(save.cats), wishes);
  for (const room of rooms) {
    const goal = room.use === 'spare' || room.use === 'leave' ? null : wishes.goals[room.use];
    room.worth = toTable(pairs, worthOfKittens(pairs, goal, room.stimulation, wishes), cats.length);
  }
  return {
    cats,
    isGrown,
    rooms,
    home: Int32Array.from(cats, (cat) => rooms.findIndex(({ id }) => id === cat.room)),
    partner: findPartners(cats, nextPair, wishes.setup.keepsCouples),
    nextPair,
    enemy: Int32Array.from(cats, (cat) => positionOf(cat.haterKey)),
    attraction: makeAttractionTable(cats, (cat) => grown.has(cat)),
    pairs,
  };
}
