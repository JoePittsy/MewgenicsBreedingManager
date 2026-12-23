import type { Adventure } from '../model/adventure';
import type { Cat } from '../model/cat';
import { describeItems, type Item } from './belongings';
import type { PartyCondition } from './condition';
import { PARTY_SIZE } from './party';
import type { Weighed } from './weighing';

/** How much every bit of health above or below enough adds. */
const HEALTH = 0.6;
const CRITICAL_CAT = -0.08;
const EMPTY_PLACE = -0.06;
/** An item that heals, and the share of the missing health that all of them can make up for. */
const HEALING = { item: 0.06, most: 0.5 };
/** A cat worth breeding, and a big haul. Both count for more as health runs out: losing the party loses them for good. */
const AT_STAKE = { cat: -0.12, haul: -0.12, danger: (health: number) => 1.25 - health };

/** What makes up a big haul. */
const BIG_HAUL = { money: 100, boxes: 5, items: 15 };
const HEALS = /\bUse: .*\bheal/i;

/** What says how well a party can take a risk, and what it would lose. */
export type RiskKind = 'health' | 'critical' | 'small' | 'healing' | 'keeper' | 'haul';

/** Everything that a party has with it, worn or not. */
export function itemsWith({ members }: PartyCondition, { backpack }: Adventure): string[] {
  return [...backpack, ...members.flatMap(({ member }) => member.items)];
}

/** The items a party has that can heal it. */
export function findHealing(party: PartyCondition, adventure: Adventure): Item[] {
  return describeItems(itemsWith(party, adventure)).filter(({ effect }) => HEALS.test(effect));
}

function weighShape({ members, health }: PartyCondition, healing: number, enoughHealth: number): Weighed<RiskKind>[] {
  const critical = members.filter(({ state }) => state === 'critical').map(({ cat }) => cat);
  const emptyPlaces = Math.max(0, PARTY_SIZE - members.length);
  return [
    { kind: 'health', cats: [], weight: HEALTH * (health - enoughHealth) },
    { kind: 'critical', cats: critical, weight: CRITICAL_CAT * critical.length },
    { kind: 'small', cats: [], weight: EMPTY_PLACE * emptyPlaces },
    { kind: 'healing', cats: [], weight: Math.min(HEALING.item * healing, HEALING.most * (1 - health)) },
  ];
}

function weighStakes(
  { members, health }: PartyCondition,
  { coins, food, furnitureBoxes, backpack }: Adventure,
  isKeeper: (cat: Cat) => boolean,
): Weighed<RiskKind>[] {
  const keepers = members.map(({ cat }) => cat).filter(isKeeper);
  const haul = (coins + food) / BIG_HAUL.money + furnitureBoxes / BIG_HAUL.boxes + backpack.length / BIG_HAUL.items;
  const danger = AT_STAKE.danger(health);
  return [
    { kind: 'keeper', cats: keepers, weight: AT_STAKE.cat * keepers.length * danger },
    { kind: 'haul', cats: [], weight: AT_STAKE.haul * Math.min(1, haul) * danger },
  ];
}

/** Weighs whether a party should take a risk. Its health speaks for that when there is more of it than `enoughHealth`. */
export function weighRisk(
  party: PartyCondition,
  adventure: Adventure,
  isKeeper: (cat: Cat) => boolean,
  enoughHealth: number,
): Weighed<RiskKind>[] {
  const healing = findHealing(party, adventure).length;
  return [...weighShape(party, healing, enoughHealth), ...weighStakes(party, adventure, isKeeper)];
}
