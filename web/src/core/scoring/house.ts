import { ageOf } from '../cats/age';
import { familyOf } from '../family/family';
import { memoizeLast } from '../memoizeLast';
import type { Cat } from '../model/cat';
import type { Save } from '../model/save';
import { averageRisks } from './averageRisk';
import type { CatScore } from './catScore';
import { filterScores, scoreInDetail } from './detailed';
import { buildScope, type Scope } from './scope';
import type { DetailedSetup, ScoringProfile } from './setup';
import { scoreSimply } from './simple';
import type { StatBasis } from './statBasis';

/** Kittens grow up the day after they turn this old. */
const KITTEN_AGE = 1;

type Rooms = ScoringProfile['rooms'];

function listCats({ cats, day }: Save, skipsKittens: boolean): Cat[] {
  return cats.filter((cat) => cat.status === 'house' && !(skipsKittens && (ageOf(cat, day) ?? Infinity) <= KITTEN_AGE));
}

/* Each step is remembered by itself, so changing a weight does not work out every risk again. */

const findScope = memoizeLast((save: Save, rooms: Rooms, skipsKittens: boolean, basis: StatBasis) =>
  buildScope({
    cats: listCats(save, skipsKittens),
    isInScope: ({ room }) => rooms === null || rooms.includes(room),
    basis,
    today: save.day,
  }),
);

const findRisks = memoizeLast(({ subjects }: Scope, { cats }: Save) => averageRisks(subjects, familyOf(cats)));

const findScores = memoizeLast((scope: Scope, risks: ReadonlyMap<number, number>, setup: DetailedSetup) => ({
  scope,
  risks,
  /** Every cat in the house. */
  all: scoreInDetail(scope, risks, setup),
}));

export type HouseScores = ReturnType<typeof findScores>;

/** Detailed scores for the cats in the house. */
export function rateHouse(save: Save, { rooms, skipsKittens, detailed }: ScoringProfile): HouseScores {
  const scope = findScope(save, rooms, skipsKittens, detailed.basis);
  return findScores(scope, findRisks(scope, save), detailed);
}

/** The scores that the player wants to see. */
export function listDetailed(save: Save, profile: ScoringProfile): readonly CatScore[] {
  const { all, scope, risks } = rateHouse(save, profile);
  return filterScores(all, scope, risks, profile.detailed);
}

export function listSimple(save: Save, { rooms, skipsKittens, simple }: ScoringProfile): readonly CatScore[] {
  const cats = listCats(save, skipsKittens).filter(({ room }) => rooms === null || rooms.includes(room));
  return cats.map((cat) => scoreSimply(cat, simple));
}
