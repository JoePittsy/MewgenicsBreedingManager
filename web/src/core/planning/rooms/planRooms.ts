import { summariseRooms } from '../../house/roomStats';
import type { RoomId } from '../../model/rooms';
import type { Save } from '../../model/save';
import { twinChance } from '../../genetics/attraction';
import { type HouseModel, modelHouse, type RoomModel } from './houseModel';
import type { PossiblePair } from './kittenWorth';
import { type Layout, membersOf } from './layoutValue';
import { comfortWith, expectedFights } from './roomValue';
import { searchLayouts } from './searchLayouts';
import type { PlanWishes, RoomUse } from './setup';
import { simulateNights } from './simulateNights';

/** Two cats that may have kittens tonight. */
export interface LikelyPair {
  a: number;
  b: number;
  /** From 0 to 1. */
  chance: number;
  risk: number;
  /** False if the pair does not fit what the player asked for, and is not the one to breed next either. */
  isWanted: boolean;
}

/** What to expect tonight. */
export interface Outlook {
  wanted: number;
  /** Those of the wanted kittens whose parents fit what the player asked for. */
  fitting: number;
  unwanted: number;
  fights: number;
}

/** A room as it would be. Cats are given by key, as the page has them already. */
export interface PlannedRoom {
  id: RoomId;
  use: RoomUse;
  cats: readonly number[];
  comfort: number;
  stimulation: number;
  /** Most likely first. */
  pairs: readonly LikelyPair[];
  outlook: Outlook;
}

export interface RoomPlan {
  rooms: readonly PlannedRoom[];
  /** Keys of the cats that would move, and the room each one goes to. */
  moves: readonly (readonly [cat: number, room: RoomId])[];
  now: Outlook;
  planned: Outlook;
}

const LEAST_CHANCE = 0.005;

function findLikelyPairs(house: HouseModel, room: RoomModel, cats: readonly number[]): [PossiblePair, number][] {
  const { size } = house.attraction;
  const chances = simulateNights(cats, house.attraction, comfortWith(room, cats.length));
  return house.pairs
    .map((pair): [PossiblePair, number] => [pair, chances.get(pair.second * size + pair.first) ?? 0])
    .filter(([, chance]) => chance > 0)
    .sort((x, y) => y[1] - x[1]);
}

function describeRoom(house: HouseModel, room: RoomModel, cats: readonly number[]): PlannedRoom {
  const likely = findLikelyPairs(house, room, cats);
  const comfort = comfortWith(room, cats.length);
  const countKittens = (isCounted: (pair: PossiblePair) => boolean) =>
    likely.reduce((sum, [pair, chance]) => {
      return isCounted(pair) ? sum + chance * (1 + twinChance(pair.a, pair.b)) : sum;
    }, 0);
  return {
    id: room.id,
    use: room.use,
    cats: [...cats.map((cat) => house.cats[cat]), ...room.ageless].flatMap((cat) => (cat ? [cat.key] : [])),
    comfort,
    stimulation: room.stimulation,
    pairs: likely
      .filter(([, chance]) => chance >= LEAST_CHANCE)
      .map(([{ a, b, risk, isWanted }, chance]) => ({ a: a.key, b: b.key, chance, risk, isWanted })),
    outlook: {
      wanted: countKittens(({ isWanted }) => isWanted),
      fitting: countKittens(({ isFitting }) => isFitting),
      unwanted: countKittens(({ isWanted }) => !isWanted),
      fights: expectedFights(cats.filter((cat) => house.isGrown[cat]).length, comfort),
    },
  };
}

function describeLayout(house: HouseModel, layout: Layout): PlannedRoom[] {
  return house.rooms.map((room, i) => describeRoom(house, room, membersOf(layout, i)));
}

function addUp(rooms: readonly PlannedRoom[]): Outlook {
  const total = (part: keyof Outlook) => rooms.reduce((sum, { outlook }) => sum + outlook[part], 0);
  return { wanted: total('wanted'), fitting: total('fitting'), unwanted: total('unwanted'), fights: total('fights') };
}

/** Where an earlier plan put each cat. Cats that were not in it stay where they are. */
function toLayout(house: HouseModel, { rooms }: RoomPlan): Layout {
  const planned = new Map(rooms.flatMap(({ id, cats }) => cats.map((key) => [key, id] as const)));
  return house.home.map((home, cat) => {
    const id = planned.get(house.cats[cat]?.key as number);
    const room = house.rooms.findIndex((room) => room.id === id);
    return room === -1 ? home : room;
  });
}

/** Works out which room each cat in the house should be in tonight. */
export function planRooms(save: Save, wishes: PlanWishes, previous?: RoomPlan): RoomPlan {
  const summaries = summariseRooms(save);
  const house = modelHouse(save, summaries, wishes);
  // Tonight's kittens and fights include the cats that are about to leave.
  const everyone = wishes.leaving.size === 0 ? house : modelHouse(save, summaries, { ...wishes, leaving: new Set() });
  const traits = Object.values(wishes.goals).map((goal) => goal.wishes);
  const layout = searchLayouts(house, traits, previous && toLayout(house, previous));
  const rooms = describeLayout(house, layout);
  const roomOf = new Map(rooms.flatMap(({ id, cats }) => cats.map((key) => [key, id] as const)));
  return {
    rooms,
    moves: save.cats.flatMap(({ key, room }) => {
      const planned = roomOf.get(key);
      return planned === undefined || planned === room ? [] : [[key, planned] as const];
    }),
    now: addUp(describeLayout(everyone, everyone.home)),
    planned: addUp(rooms),
  };
}
