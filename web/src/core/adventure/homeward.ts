import { findArea, isGoal, LAST_CHAPTER } from '../gameData/areas';
import type { Adventure } from '../model/adventure';
import type { Cat } from '../model/cat';
import type { AreaInfo } from '../model/gameData';
import { describeItems, type Item } from './belongings';
import type { PartyCondition } from './condition';
import { PARTY_SIZE } from './party';
import { isClearLead, LEAST_REASON, leadOf, type Size, sizeOf, type Weighed } from './weighing';

/** How much health a party needs for that alone to speak for carrying on, and how much every bit above or below adds. */
const HEALTH = { enough: 0.6, weight: 0.6 };
const CRITICAL_CAT = -0.08;
const EMPTY_PLACE = -0.06;
/** An item that heals, and the share of the missing health that all of them can make up for. */
const HEALING = { item: 0.06, most: 0.5 };
/** For each class that has yet to finish what is ahead. Counts in full from two thirds of health, and not at all below one. */
const NEW_CLASS = { weight: 0.08, from: 1 / 3, full: 2 / 3 };
/** A cat worth breeding, and a big haul. Both count for more as health runs out: losing the party loses them for good. */
const AT_STAKE = { cat: -0.12, haul: -0.12, risk: (health: number) => 1.25 - health };
/** Items that have been on an adventure before always break after the last chapter, and half the time before it. */
const WORN_GEAR = -0.04;

/** What makes up a big haul. */
const BIG_HAUL = { money: 100, boxes: 5, items: 15 };
const HEALS = /\bUse: .*\bheal/i;

export type HomewardKind = 'health' | 'critical' | 'small' | 'healing' | 'new' | 'keeper' | 'haul' | 'gear';

export interface HomewardReason {
  kind: HomewardKind;
  /** Whether it speaks for what is advised, or against it. */
  isFor: boolean;
  size: Size;
  /** The ones that it is down to. */
  cats: readonly Cat[];
}

export interface HomewardAdvice {
  shouldCarryOn: boolean;
  /** False when there is little in it. */
  isClear: boolean;
  /** Whether the boss is beaten, which is the only time that a party can go home. */
  isTime: boolean;
  /** Where carrying on leads. Null when there is still a choice of ways. */
  next: AreaInfo | null;
  /** The area ahead that the game keeps count of finishing with each class. */
  goal: AreaInfo | null;
  healing: readonly Item[];
  /** What speaks for the advice, then what speaks against it. The most important ones first. */
  reasons: readonly HomewardReason[];
}

type Reason = Weighed<HomewardKind>;

/** Areas that a party can carry on to, as far as the player has been before. The rest is left for them to find out. */
function knownNext(area: string, { unlocked }: Adventure): AreaInfo[] {
  const ids = findArea(area)?.next ?? [];
  return ids.filter((id) => unlocked.includes(id)).flatMap((id) => findArea(id) ?? []);
}

function findGoal(next: AreaInfo | null, adventure: Adventure): AreaInfo | null {
  if (!next || isGoal(next)) return next;
  const [after = null, other] = knownNext(next.id, adventure);
  return other ? null : findGoal(after, adventure);
}

function weighShape({ members, health }: PartyCondition, healing: number): Reason[] {
  const critical = members.filter(({ state }) => state === 'critical').map(({ cat }) => cat);
  const emptyPlaces = Math.max(0, PARTY_SIZE - members.length);
  return [
    { kind: 'health', cats: [], weight: HEALTH.weight * (health - HEALTH.enough) },
    { kind: 'critical', cats: critical, weight: CRITICAL_CAT * critical.length },
    { kind: 'small', cats: [], weight: EMPTY_PLACE * emptyPlaces },
    { kind: 'healing', cats: [], weight: Math.min(HEALING.item * healing, HEALING.most * (1 - health)) },
  ];
}

/** Weighs the classes in the party that have yet to finish what is ahead. */
function weighClasses({ members, health }: PartyCondition, goal: AreaInfo | null, { finishedWith }: Adventure): Reason {
  const classes = [...new Map(members.map(({ cat }) => [cat.className, cat])).values()];
  const cats = goal ? classes.filter(({ className }) => !finishedWith[goal.id]?.includes(className)) : [];
  const share = (health - NEW_CLASS.from) / (NEW_CLASS.full - NEW_CLASS.from);
  return { kind: 'new', cats, weight: NEW_CLASS.weight * cats.length * Math.min(1, Math.max(0, share)) };
}

function weighStakes(
  { members, health }: PartyCondition,
  { coins, food, furnitureBoxes, backpack }: Adventure,
  isKeeper: (cat: Cat) => boolean,
): Reason[] {
  const keepers = members.map(({ cat }) => cat).filter(isKeeper);
  const haul = (coins + food) / BIG_HAUL.money + furnitureBoxes / BIG_HAUL.boxes + backpack.length / BIG_HAUL.items;
  const risk = AT_STAKE.risk(health);
  return [
    { kind: 'keeper', cats: keepers, weight: AT_STAKE.cat * keepers.length * risk },
    { kind: 'haul', cats: [], weight: AT_STAKE.haul * Math.min(1, haul) * risk },
  ];
}

/**
 * Says whether a party should carry on after the area it is in, or go home with what it has. This is a rule of thumb of
 * our own. It only looks at the party, never at the map, and gives nothing before the player has been further than this.
 */
export function adviseHomeward(
  party: PartyCondition,
  adventure: Adventure,
  isKeeper: (cat: Cat) => boolean,
): HomewardAdvice | null {
  const ways = knownNext(adventure.area, adventure);
  if (ways.length === 0 || party.members.length === 0) return null;
  const next = ways.length === 1 ? (ways[0] ?? null) : null;
  const goal = findGoal(next, adventure);
  const items = [...adventure.backpack, ...party.members.flatMap(({ member }) => member.items)];
  const healing = describeItems(items).filter(({ effect }) => HEALS.test(effect));
  const isLast = ways.some(({ chapter }) => chapter === LAST_CHAPTER);
  const weighed: Reason[] = [
    ...weighShape(party, healing.length),
    weighClasses(party, goal, adventure),
    ...weighStakes(party, adventure, isKeeper),
    { kind: 'gear', cats: [], weight: isLast && items.length > 0 ? WORN_GEAR : 0 },
  ];
  const lead = leadOf(weighed);
  const direction = lead >= 0 ? 1 : -1;
  const reasons = weighed
    .filter(({ weight }) => Math.abs(weight) >= LEAST_REASON)
    .sort((a, b) => direction * (b.weight - a.weight))
    .map(({ kind, cats, weight }) => ({ kind, cats, isFor: weight * direction > 0, size: sizeOf(weight) }));
  const isTime = party.members.some(({ member }) => member.areasCleared.includes(adventure.area));
  return { shouldCarryOn: lead >= 0, isClear: isClearLead(lead), isTime, next, goal, healing, reasons };
}
