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

/** What the hard path costs a party: for all of its health gone, for each empty place, and for being hard at all. */
const HARD_COST = { noHealth: 0.4, emptyPlace: 0.08, whenFit: 0.02, whenNot: 0.05 };
/** What each class is worth that has yet to finish a route. Only a party in good shape should take the hard path for that. */
const NEW_CLASS = 0.15;
/** Differences smaller than this are not worth mentioning. */
const LEAST_REASON = 0.02;
const CLEAR_LEAD = 0.12;
/** The least weight for a second and a third mark. */
const [MEDIUM, LARGE] = [0.07, 0.16];

/** Something that matters to the choice. */
export interface RouteReason {
  kind: Strength | 'hurt' | 'small' | 'hard' | 'new';
  /** The route that it speaks for, or null when it goes both ways. */
  favours: RouteInfo | null;
  /** How much it matters. */
  size: 1 | 2 | 3;
  /** The ones that it is down to. */
  cats: readonly Cat[];
}

export interface RouteAdvice {
  best: RouteInfo;
  /** False when there is little in it. */
  isClear: boolean;
  /** What speaks for the best route, then what goes both ways, then what speaks against it. The most important ones first. */
  reasons: readonly RouteReason[];
}

/** What a reason adds to the easy route, or takes off it when it speaks for the hard one. */
interface Weighed {
  kind: RouteReason['kind'];
  weight: number;
  cats: readonly Cat[];
}

/** Whether the player still gets to choose. Before both ways are unlocked, there is nothing to choose, or to give away. */
export function isChoosingRoute({ area, hasBothRoutes }: Adventure): boolean {
  return hasBothRoutes && area === CROSSROADS;
}

/** The route that the player is at the start of, with no other way to go until it ends. Null before both are unlocked. */
export function findRouteTaken({ area, hasBothRoutes }: Adventure): RouteInfo | null {
  return (hasBothRoutes && ROUTES.find(({ areas }) => areas[0] === area)) || null;
}

function hasStrength(cat: Cat, strength: Strength): boolean {
  const infos = [...cat.abilities.map((id) => ABILITIES[id]), ...cat.passives.map((id) => PASSIVES[id])];
  return infos.some((info) => info?.goodFor?.includes(strength));
}

function weighStrengths(easy: RouteInfo, hard: RouteInfo, { members }: PartyCondition): Weighed[] {
  return STRENGTHS.map((kind) => {
    const cats = members.map(({ cat }) => cat).filter((cat) => hasStrength(cat, kind));
    const difference = easy.enemies[TARGETS[kind]] - hard.enemies[TARGETS[kind]];
    return { kind, cats, weight: (difference * cats.length) / PARTY_SIZE };
  });
}

function weighShape({ members, health, outlook }: PartyCondition): Weighed[] {
  const emptyPlaces = Math.max(0, PARTY_SIZE - members.length);
  return [
    { kind: 'hurt', cats: [], weight: HARD_COST.noHealth * (1 - health) },
    { kind: 'small', cats: [], weight: HARD_COST.emptyPlace * emptyPlaces },
    { kind: 'hard', cats: [], weight: outlook === 'good' ? HARD_COST.whenFit : HARD_COST.whenNot },
  ];
}

/** Weighs what the classes in the party have yet to finish. Those that have finished neither route go both ways. */
function weighClasses(
  [easy, hard]: readonly RouteInfo[],
  { members, outlook }: PartyCondition,
  finishedWith: Adventure['finishedWith'],
): Weighed[] {
  const classes = [...new Map(members.map(({ cat }) => [cat.className, cat])).values()];
  const isNewTo = (route: RouteInfo | undefined, cat: Cat) =>
    !finishedWith[route?.areas.at(-1) ?? '']?.includes(cat.className);
  const pick = (toEasy: boolean, toHard: boolean) =>
    classes.filter((cat) => isNewTo(easy, cat) === toEasy && isNewTo(hard, cat) === toHard);
  const [onlyEasy, onlyHard, both] = [pick(true, false), pick(false, true), pick(true, true)];
  const hardWeight = outlook === 'good' ? NEW_CLASS * onlyHard.length : LEAST_REASON;
  return [
    { kind: 'new', cats: onlyEasy, weight: NEW_CLASS * onlyEasy.length },
    { kind: 'new', cats: onlyHard, weight: onlyHard.length > 0 ? -hardWeight : 0 },
    { kind: 'new', cats: both, weight: 0 },
  ];
}

function sizeOf(weight: number): RouteReason['size'] {
  if (Math.abs(weight) >= LARGE) return 3;
  return Math.abs(weight) >= MEDIUM ? 2 : 1;
}

/**
 * Says which way through the first act suits a party better. This is a rule of thumb of our own, based on
 * which enemies each way can have and what the player has yet to finish. It never looks at the player's own map.
 */
export function adviseRoute(party: PartyCondition, finishedWith: Adventure['finishedWith']): RouteAdvice | null {
  const [easy, hard] = [ROUTES.find(({ isHard }) => !isHard), ROUTES.find(({ isHard }) => isHard)];
  if (!easy || !hard || party.members.length === 0) return null;
  const weighed = [...weighStrengths(easy, hard, party), ...weighShape(party), ...weighClasses([easy, hard], party, finishedWith)];
  const lead = weighed.reduce((sum, { weight }) => sum + weight, 0);
  const direction = lead >= 0 ? 1 : -1;
  const reasons = weighed
    .filter(({ kind, cats, weight }) => Math.abs(weight) >= LEAST_REASON || (kind === 'new' && weight === 0 && cats.length > 0))
    .sort((a, b) => direction * (b.weight - a.weight))
    .map(({ kind, cats, weight }): RouteReason => {
      const favours = weight > 0 ? easy : hard;
      return { kind, cats, favours: weight === 0 ? null : favours, size: sizeOf(weight) };
    });
  return { best: lead >= 0 ? easy : hard, isClear: Math.abs(lead) >= CLEAR_LEAD, reasons };
}
