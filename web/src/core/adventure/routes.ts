import abilities from '../gameData/abilities.json';
import passives from '../gameData/passives.json';
import routes from '../gameData/routes.json';
import type { Adventure } from '../model/adventure';
import type { Cat } from '../model/cat';
import type { AbilityInfo, RouteInfo, Strength } from '../model/gameData';
import type { PartyCondition } from './condition';
import { PARTY_SIZE } from './party';

const ABILITIES: Record<string, AbilityInfo> = abilities;
const PASSIVES: Record<string, AbilityInfo> = passives;
const ROUTES: readonly RouteInfo[] = routes;
/** Where the two routes part. */
const CROSSROADS = 'alley';

/** Which kind of enemy each strength is good against. */
const TARGETS: Record<Strength, keyof RouteInfo['enemies']> = {
  holy: 'undead',
  area: 'tiny',
  lingering: 'lasting',
  ground: 'grounded',
};
const STRENGTHS = Object.keys(TARGETS) as Strength[];

/** What the hard path costs a party: always, for all of its health gone, and for each empty place. */
const HARD_COST = { always: 0.05, noHealth: 0.4, emptyPlace: 0.08 };
/** Differences smaller than this are not worth mentioning. */
const LEAST_REASON = 0.02;
const CLEAR_LEAD = 0.12;

/** Why one route suits the party. `cats` are the ones that it is down to. */
export interface RouteReason {
  kind: Strength | 'hurt' | 'small';
  weight: number;
  cats: readonly Cat[];
}

export interface RouteAdvice {
  best: RouteInfo;
  other: RouteInfo;
  /** False when there is little in it. */
  isClear: boolean;
  /** The most important ones first. */
  reasons: readonly RouteReason[];
  /** What speaks for the other route. */
  against: readonly RouteReason[];
}

/** Whether the player still gets to choose. Before both ways are unlocked, there is nothing to choose, or to give away. */
export function isChoosingRoute({ area, hasBothRoutes }: Adventure): boolean {
  return hasBothRoutes && area === CROSSROADS;
}

function hasStrength(cat: Cat, strength: Strength): boolean {
  const infos = [...cat.abilities.map((id) => ABILITIES[id]), ...cat.passives.map((id) => PASSIVES[id])];
  return infos.some((info) => info?.goodFor?.includes(strength));
}

/** Reasons to take the first route rather than the second. Those with a negative weight speak for the second. */
function compare(first: RouteInfo, second: RouteInfo, { members, health }: PartyCondition): RouteReason[] {
  const strengths = STRENGTHS.map((kind): RouteReason => {
    const cats = members.map(({ cat }) => cat).filter((cat) => hasStrength(cat, kind));
    const difference = first.enemies[TARGETS[kind]] - second.enemies[TARGETS[kind]];
    return { kind, cats, weight: (difference * cats.length) / PARTY_SIZE };
  });
  const effort = Number(second.isHard) - Number(first.isHard);
  const battered = members.filter(({ state }) => state !== 'fine').map(({ cat }) => cat);
  const emptyPlaces = Math.max(0, PARTY_SIZE - members.length);
  return [
    ...strengths,
    { kind: 'hurt', cats: battered, weight: effort * HARD_COST.noHealth * (1 - health) },
    { kind: 'small', cats: [], weight: effort * HARD_COST.emptyPlace * emptyPlaces },
  ];
}

/**
 * Says which way through the first act suits a party better. This is a rule of thumb of our own, based on
 * which enemies each way can have. It never looks at the player's own map.
 */
export function adviseRoute(party: PartyCondition): RouteAdvice | null {
  const [easy, hard] = [ROUTES.find(({ isHard }) => !isHard), ROUTES.find(({ isHard }) => isHard)];
  if (!easy || !hard || party.members.length === 0) return null;
  const reasons = compare(easy, hard, party);
  const lead = reasons.reduce((sum, { weight }) => sum + weight, HARD_COST.always);
  const direction = lead >= 0 ? 1 : -1;
  const pick = (sign: number) =>
    reasons.filter(({ weight }) => sign * weight >= LEAST_REASON).sort((a, b) => sign * (b.weight - a.weight));
  return {
    best: lead >= 0 ? easy : hard,
    other: lead >= 0 ? hard : easy,
    isClear: Math.abs(lead) >= CLEAR_LEAD,
    reasons: pick(direction),
    against: pick(-direction),
  };
}
