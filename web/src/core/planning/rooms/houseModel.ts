import { ageOf, isAgeless } from '../../cats/age';
import { familyOf } from '../../family/family';
import type { RoomSummary } from '../../house/roomStats';
import type { Cat } from '../../model/cat';
import type { RoomId } from '../../model/rooms';
import type { Save } from '../../model/save';
import { findPossiblePairs, type PossiblePair, worthOfKittens } from './kittenWorth';
import { type AttractionTable, makeAttractionTable } from './nightOdds';
import { chooseUses, type PlanWishes, type RoomChoice } from './setup';

/** Kittens grow up on their second day. */
const GROWN_AGE = 2;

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
  /** Each cat's lover, if they love each other, or -1. */
  lover: Int32Array;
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

export function modelHouse(save: Save, summaries: readonly RoomSummary[], wishes: PlanWishes): HouseModel {
  const residents = save.cats.filter((cat) => cat.status === 'house');
  const rooms = modelRooms(summaries, residents, wishes);
  const included = residents.filter((cat) => rooms.some(({ id }) => id === cat.room));
  placeAgeless(rooms, included.filter(isAgeless));
  const cats = included.filter((cat) => !isAgeless(cat));
  const isGrown = cats.map((cat) => (ageOf(cat, save.day) ?? GROWN_AGE) >= GROWN_AGE);
  const grown = new Set(cats.filter((_, i) => isGrown[i]));
  const positions = new Map(cats.map((cat, i) => [cat.key, i]));
  const positionOf = (key: number | null) => positions.get(key ?? -1) ?? -1;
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
    lover: Int32Array.from(cats, (cat) => {
      const lover = positionOf(cat.loverKey);
      return cats[lover]?.loverKey === cat.key ? lover : -1;
    }),
    enemy: Int32Array.from(cats, (cat) => positionOf(cat.haterKey)),
    attraction: makeAttractionTable(cats, (cat) => grown.has(cat)),
    pairs,
  };
}
