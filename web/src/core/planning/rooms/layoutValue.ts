import type { Cat } from '../../model/cat';
import { ratedTraitsOf } from '../../scoring/catTraits';
import { STRONGEST_WISH, type Wishes } from '../goals';
import type { HouseModel, RoomModel } from './houseModel';
import { roomValue } from './roomValue';

/** The room that each cat is in, both by position. */
export type Layout = Int32Array;

/** What matters about a layout besides what happens in each room. */
export interface Preferences {
  /** The traits wanted for each goal. */
  wishes: readonly Wishes[];
  keepsCouples: boolean;
}

/** Keeps cats where they are, unless moving them is worth the trouble. */
const MOVE = 0.05;
const COUPLE_APART = 1;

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

/** Works out what it costs to have a cat where it is in the given layout. */
export function makeCosts(house: HouseModel, layout: Layout, preferences: Preferences): (cat: number) => number {
  const { cats, rooms, home, lover } = house;
  const costs = cats.map((cat, i) =>
    rooms.map((room, to) => lossIn(room, cat, preferences.wishes) + (to === home[i] ? 0 : MOVE)),
  );
  const isApart = (cat: number) => lover[cat] !== -1 && layout[lover[cat] as number] !== layout[cat];
  return (cat) => {
    const place = costs[cat]?.[layout[cat] as number] ?? 0;
    return place + (preferences.keepsCouples && isApart(cat) ? COUPLE_APART : 0);
  };
}

export function membersOf(layout: Layout, room: number): number[] {
  return [...layout.keys()].filter((cat) => layout[cat] === room);
}

/** How good a whole layout is. Only useful for comparing layouts of the same house. */
export function layoutValue(house: HouseModel, layout: Layout, preferences: Preferences): number {
  const costOf = makeCosts(house, layout, preferences);
  const costs = house.cats.reduce((sum, _, cat) => {
    // Both cats of a couple would count it.
    const isSecond = preferences.keepsCouples && (house.lover[cat] as number) > cat;
    return sum + costOf(cat) - (isSecond && layout[house.lover[cat] as number] !== layout[cat] ? COUPLE_APART : 0);
  }, 0);
  return house.rooms.reduce((sum, room, i) => sum + roomValue(house, room, membersOf(layout, i)), 0) - costs;
}
