import abilities from '../gameData/abilities.json';
import passives from '../gameData/passives.json';
import type { Cat } from '../model/cat';
import type { AbilityInfo } from '../model/gameData';

/** Chance of a kitten having something, by its id. */
export type Odds = Map<string, number>;

const ABILITIES: Record<string, AbilityInfo> = abilities;
const PASSIVES: Record<string, AbilityInfo> = passives;
const SKILL_SHARE = 'SkillShare';
const DISORDER_CHANCE = 0.15;

function toChance(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

/** Kittens learn the ordinary version of an upgraded ability. */
function withoutUpgrade(id: string): string {
  const plain = id.endsWith('2') ? id.slice(0, -1) : id;
  return ABILITIES[plain] ? plain : id;
}

/** The first ability is the basic attack, which is not passed on like the others. */
function activesOf(cat: Cat): string[] {
  return cat.abilities.slice(1).map(withoutUpgrade);
}

/** The odds for one attempt: first a parent is picked, then any one of the things it has. */
function pickOne(ofA: readonly string[], ofB: readonly string[], chanceOfA: number): Odds {
  const odds: Odds = new Map();
  for (const [ids, chance] of [[ofA, chanceOfA], [ofB, 1 - chanceOfA]] as const) {
    for (const id of ids) odds.set(id, (odds.get(id) ?? 0) + chance / ids.length);
  }
  return odds;
}

/** The parents are equally likely, unless only one has something from a class and stimulation favours it. */
function chanceOfFirst(hasClassA: boolean, hasClassB: boolean, stimulation: number): number {
  if (hasClassA === hasClassB) return 0.5;
  const favoured = 0.5 + toChance(stimulation / 100) / 2;
  return hasClassA ? favoured : 1 - favoured;
}

function hasClassItem(ids: readonly string[], infos: Record<string, AbilityInfo>): boolean {
  return ids.some((id) => infos[id]?.isCollarless !== true);
}

/** A kitten gets two attempts at inheriting an active ability. */
export function activeOdds(a: Cat, b: Cat, stimulation: number): Odds {
  const [ofA, ofB] = [activesOf(a), activesOf(b)];
  const chanceOfA = chanceOfFirst(hasClassItem(ofA, ABILITIES), hasClassItem(ofB, ABILITIES), stimulation);
  const first = toChance(0.2 + 0.025 * stimulation);
  const second = toChance(0.02 + 0.005 * stimulation);
  const picks = pickOne(ofA, ofB, chanceOfA);
  return new Map([...picks].map(([id, pick]) => [id, 1 - (1 - first * pick) * (1 - second * pick)]));
}

/** Upgraded Skill Share always passes on the parent's other passive. If both have it, only the father's counts. */
function sharedPassive(a: Cat, b: Cat): string | undefined {
  const parents = b.gender === 'male' ? [b, a] : [a, b];
  const sharer = parents.find(({ passives: ids, passiveTiers }) => (passiveTiers[ids.indexOf(SKILL_SHARE)] ?? 0) > 1);
  return sharer?.passives.find((id) => id !== SKILL_SHARE);
}

/** A kitten gets one attempt at inheriting a passive. It replaces one passed on by Skill Share. */
export function passiveOdds(a: Cat, b: Cat, stimulation: number): Odds {
  const chanceOfA = chanceOfFirst(hasClassItem(a.passives, PASSIVES), hasClassItem(b.passives, PASSIVES), stimulation);
  const attempt = toChance(0.05 + 0.01 * stimulation);
  const odds: Odds = new Map([...pickOne(a.passives, b.passives, chanceOfA)].map(([id, pick]) => [id, attempt * pick]));
  odds.delete(SKILL_SHARE);
  const shared = sharedPassive(a, b);
  if (shared !== undefined) {
    odds.delete(shared);
    odds.set(shared, 1 - [...odds.values()].reduce((sum, chance) => sum + chance, 0));
  }
  return odds;
}

/** Each parent separately has a chance to pass on one of its disorders. Nothing in the house changes this. */
export function disorderOdds(a: Cat, b: Cat): Odds {
  const odds: Odds = new Map();
  for (const { disorders } of [a, b]) {
    for (const id of disorders) odds.set(id, 1 - (1 - (odds.get(id) ?? 0)) * (1 - DISORDER_CHANCE / disorders.length));
  }
  return odds;
}
