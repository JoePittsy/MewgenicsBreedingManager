import { makeRandom } from '../../random';
import type { HouseModel, RoomModel } from './houseModel';
import { type Layout, layoutValue, makeCosts, membersOf, type Preferences } from './layoutValue';
import { roomValue } from './roomValue';

const TRIES_PER_CAT = 700;
const FEWEST_TRIES = 20_000;
const MOST_TRIES = 60_000;
/** How much worse a layout may be at first and still be tried further. Goes down along the way. */
const LENIENCES = [0.1, 1] as const;
const LAST_LENIENCE = 0.005;
/** How much better a new plan must be to replace the previous one. */
const CHANGE_OF_PLAN = 0.5;

interface Move {
  cat: number;
  room: number;
  /** A cat that goes the other way. */
  other?: number | undefined;
}

/** Tries out changes to a layout. Only works out the rooms that a change affects. */
class Search {
  readonly layout: Layout;
  readonly members: number[][];
  readonly #house: HouseModel;
  readonly #values: number[];
  readonly #costOf: (cat: number) => number;

  constructor(house: HouseModel, preferences: Preferences) {
    this.#house = house;
    this.layout = house.home.slice();
    this.members = house.rooms.map((_, room) => membersOf(this.layout, room));
    this.#values = house.rooms.map((_, room) => this.#valueOf(room));
    this.#costOf = makeCosts(house, this.layout, preferences);
  }

  #valueOf(room: number): number {
    return roomValue(this.#house, this.#house.rooms[room] as RoomModel, this.members[room] as number[]);
  }

  #put(cat: number, room: number): void {
    const from = this.members[this.layout[cat] as number] as number[];
    from[from.indexOf(cat)] = from.at(-1) as number;
    from.pop();
    this.members[room]?.push(cat);
    this.layout[cat] = room;
  }

  #costsOf({ cat, other }: Move): number {
    return this.#costOf(cat) + (other === undefined ? 0 : this.#costOf(other));
  }

  /** Makes a move and returns what it gains, or takes it back if it loses more than `lenience`. */
  tryMove(move: Move, lenience: number): number {
    const { cat, room, other } = move;
    const from = this.layout[cat] as number;
    const before = (this.#values[from] as number) + (this.#values[room] as number) - this.#costsOf(move);
    this.#put(cat, room);
    if (other !== undefined) this.#put(other, from);
    const [fromValue, toValue] = [this.#valueOf(from), this.#valueOf(room)];
    const gain = fromValue + toValue - this.#costsOf(move) - before;
    if (gain > -lenience) {
      this.#values[from] = fromValue;
      this.#values[room] = toValue;
      return gain;
    }
    this.#put(cat, from);
    if (other !== undefined) this.#put(other, room);
    return 0;
  }
}

function countTries({ cats, rooms }: HouseModel): number {
  if (cats.length === 0 || rooms.length < 2) return 0;
  return Math.min(Math.max(cats.length * TRIES_PER_CAT, FEWEST_TRIES), MOST_TRIES);
}

/**
 * Tries many small changes to the current layout. Early on it also accepts some that make things worse, so that it does
 * not get stuck with the first layout that is hard to improve.
 */
function improve(search: Search, house: HouseModel, tries: number, firstLenience: number): { gain: number; layout: Layout } {
  const random = makeRandom(1);
  const pick = (count: number) => Math.floor(random() * count);
  const count = house.rooms.length;
  let gained = 0;
  let best = { gain: 0, layout: search.layout.slice() };
  for (let i = 0; i < tries; i++) {
    const lenience = firstLenience * (LAST_LENIENCE / firstLenience) ** (i / tries);
    const cat = pick(house.cats.length);
    const room = ((search.layout[cat] as number) + 1 + pick(count - 1)) % count;
    const members = search.members[room] as number[];
    const other = random() < 0.5 ? members[pick(members.length)] : undefined;
    gained += search.tryMove({ cat, room, other }, -lenience * Math.log(1 - random()));
    if (gained > best.gain + 1e-9) best = { gain: gained, layout: search.layout.slice() };
  }
  return best;
}

/**
 * Looks for the best layout. A cautious search does better in some houses and a bold one in others, so it does both.
 * Sticks to the previous plan if that is nearly as good, so that it doesn't change while the player is carrying it out.
 */
export function searchLayouts(house: HouseModel, preferences: Preferences, previous?: Layout): Layout {
  const tries = countTries(house) / LENIENCES.length;
  const results = LENIENCES.map((lenience) => improve(new Search(house, preferences), house, tries, lenience));
  const { layout } = results.reduce((best, result) => (result.gain > best.gain ? result : best));
  if (!previous) return layout;
  const isWorthIt = layoutValue(house, layout, preferences) > layoutValue(house, previous, preferences) + CHANGE_OF_PLAN;
  return isWorthIt ? layout : previous;
}
