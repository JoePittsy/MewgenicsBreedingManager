import type { Conditions } from '../breeding/pair';
import { isAgeless } from '../cats/age';
import type { Cat } from '../model/cat';
import { HOUSE_STATS, type HouseStatValues } from '../model/houseStats';
import { ROOM_IDS, type RoomId } from '../model/rooms';
import type { Save } from '../model/save';
import { furnitureInfo } from './furniture';

/** A room holds this many cats before each one more takes away 1 comfort. */
const UNCROWDED_CATS = 4;
/** What a cat that never ages adds to its room. */
const AGELESS_BONUS: Partial<HouseStatValues> = { comfort: 1, stimulation: 1, appeal: 1 };

export interface RoomSummary {
  /** Empty for furniture in storage. */
  room: RoomId | '';
  cats: number;
  furniture: number;
  /** Totals as the game uses them, with any crowding taken off comfort. */
  stats: HouseStatValues;
  /** Comfort lost to crowding. */
  crowding: number;
}

/** Comfort lost with this many cats in a room. */
export function crowdingOf(cats: number): number {
  return Math.max(cats - UNCROWDED_CATS, 0);
}

function addUp(parts: readonly Partial<HouseStatValues>[]): HouseStatValues {
  const total = (stat: keyof HouseStatValues) => parts.reduce((sum, part) => sum + (part[stat] ?? 0), 0);
  return Object.fromEntries(HOUSE_STATS.map((stat) => [stat, total(stat)])) as HouseStatValues;
}

type House = Pick<Save, 'cats' | 'furniture' | 'unlockedRooms'>;

export function summariseRoom(room: RoomId | '', { cats, furniture }: House): RoomSummary {
  const items = furniture.filter((item) => item.room === room);
  const tenants = room === '' ? [] : cats.filter((cat: Cat) => cat.status === 'house' && cat.room === room);
  const bonuses = tenants.filter(isAgeless).map(() => AGELESS_BONUS);
  const crowding = crowdingOf(tenants.length);
  const stats = addUp([...items.map(({ name }) => furnitureInfo(name).stats), ...bonuses, { comfort: -crowding }]);
  return { room, cats: tenants.length, furniture: items.length, stats, crowding };
}

/** Totals for every unlocked room, top floor first. */
export function summariseRooms(house: House): RoomSummary[] {
  return ROOM_IDS.filter((room) => house.unlockedRooms.includes(room)).map((room) => summariseRoom(room, house));
}

/** What a pair gets from a room they have to themselves. */
export function pairConditions({ stats, crowding }: RoomSummary): Conditions {
  return { stimulation: stats.stimulation, comfort: stats.comfort + crowding };
}

/** The room whose kittens inherit the most. Comfort settles ties. */
export function bestNursery(rooms: readonly RoomSummary[]): RoomSummary | undefined {
  const [best] = [...rooms].sort((x, y) => {
    const [first, second] = [pairConditions(x), pairConditions(y)];
    return second.stimulation - first.stimulation || second.comfort - first.comfort;
  });
  return best;
}
