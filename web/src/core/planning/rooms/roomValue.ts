import { crowdingOf } from '../../house/roomStats';
import type { HouseModel, RoomModel } from './houseModel';
import { forEachMatch } from './nightOdds';

/* What makes a layout good or bad. A middling kitten is worth about 1. */
const FIGHT = 0.4;
const ENEMIES_TOGETHER = 1;
/** For every cat over the room's limit. Enough to outweigh anything gained by it. */
const OVER_LIMIT = 100;

/** A cat's chance of starting a fight for each step that its room falls short of being perfectly comfortable. */
const FIGHT_CHANCE = 0.15;

export function comfortWith({ comfort, ageless }: RoomModel, cats: number): number {
  return comfort - crowdingOf(cats + ageless.length);
}

/** Fights to expect tonight. More than one for every two cats is not possible. */
export function expectedFights(grown: number, comfort: number): number {
  if (grown < 2) return 0;
  return Math.min(grown * FIGHT_CHANCE * Math.max(1 - 0.1 * comfort, 0), grown / 2);
}

/** How good it is to have these cats in a room together tonight. */
export function roomValue(house: HouseModel, room: RoomModel, cats: readonly number[]): number {
  const { attraction, isGrown, enemy } = house;
  const comfort = comfortWith(room, cats.length);
  let value = 0;
  forEachMatch(cats, attraction, comfort, (a, b, chance) => {
    value += chance * (room.worth[a * attraction.size + b] as number);
  });
  let grown = 0;
  for (const cat of cats) {
    if (isGrown[cat]) grown++;
    if (enemy[cat] !== -1 && cats.includes(enemy[cat] as number)) value -= ENEMIES_TOGETHER;
  }
  const extra = room.limit === null ? 0 : Math.max(cats.length - room.limit, 0);
  return value - expectedFights(grown, comfort) * FIGHT - extra * OVER_LIMIT;
}
