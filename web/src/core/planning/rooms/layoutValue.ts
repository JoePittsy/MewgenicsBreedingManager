import type { Cat } from '../../model/cat';
import { ratedTraitsOf } from '../../scoring/catTraits';
import { STRONGEST_WISH, type Wishes } from '../goals';
import type { HouseModel, RoomModel } from './houseModel';
import { roomValue } from './roomValue';

/** The room that each cat is in, both by position. */
export type Layout = Int32Array;

/** Keeps cats where they are, unless moving them is worth the trouble. */
const MOVE = 0.1;
const APART = 1;
/** For each of the cats to breed next that is in a room for cats that don't. */
const IDLE = 1;

/** What a room may cost a cat: mutation can replace wanted mutations, and health can cure wanted disorders. */
function lossIn({ mutation, health }: RoomModel, cat: Cat, wishes: readonly Wishes[]): number {
  let loss = 0;
  for (const { key, kind } of ratedTraitsOf(cat)) {
    const strength = Math.max(0, ...wishes.map((wish) => wish[key] ?? 0)) / STRONGEST_WISH;
    if (kind === 'mutation') loss += (strength * Math.max(mutation, 0)) / 100;
    if (kind === 'disorder') loss += (strength * Math.max(health, 0)) / 100;
  }
  return loss;
}

function isApart({ partner }: HouseModel, layout: Layout, cat: number): boolean {
  return partner[cat] !== -1 && layout[partner[cat] as number] !== layout[cat];
}

/** Works out what it costs to have a cat where it is in the given layout. */
export function makeCosts(house: HouseModel, layout: Layout, wishes: readonly Wishes[]): (cat: number) => number {
  const { cats, rooms, home, nextPair } = house;
  const costs = cats.map((cat, i) =>
    rooms.map((room, to) => {
      const idle = room.use === 'spare' && nextPair.includes(i) ? IDLE : 0;
      return lossIn(room, cat, wishes) + idle + (to === home[i] ? 0 : MOVE);
    }),
  );
  return (cat) => (costs[cat]?.[layout[cat] as number] ?? 0) + (isApart(house, layout, cat) ? APART : 0);
}

export function membersOf(layout: Layout, room: number): number[] {
  return [...layout.keys()].filter((cat) => layout[cat] === room);
}

/** How good a whole layout is, given the traits wanted for each goal. Only for comparing layouts of the same house. */
export function layoutValue(house: HouseModel, layout: Layout, wishes: readonly Wishes[]): number {
  const costOf = makeCosts(house, layout, wishes);
  const costs = house.cats.reduce((sum, _, cat) => {
    // Both cats would count being apart.
    const isCounted = (house.partner[cat] as number) > cat && isApart(house, layout, cat);
    return sum + costOf(cat) - (isCounted ? APART : 0);
  }, 0);
  return house.rooms.reduce((sum, room, i) => sum + roomValue(house, room, membersOf(layout, i)), 0) - costs;
}
