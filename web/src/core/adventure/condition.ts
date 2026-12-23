import { classBonuses } from '../gameData/classes';
import { describeItem } from '../gameData/items';
import passives from '../gameData/passives.json';
import type { PartyMember } from '../model/adventure';
import type { Cat } from '../model/cat';
import type { AbilityInfo } from '../model/gameData';
import type { StatValues } from '../model/stats';
import { findSets, type SetProgress } from './setBonuses';

const PASSIVES: Record<string, AbilityInfo> = passives;
const CON = 2;
const HEALTH_PER_CON = 4;
/** Shares of a cat's or party's health. */
const CRITICAL = 1 / 3;
const HEALTHY = 2 / 3;

export type Health = 'fine' | 'hurt' | 'critical';
export type Outlook = 'good' | 'mixed' | 'bad';

export interface MemberCondition {
  cat: Cat;
  member: PartyMember;
  /** Stats in a fight: with class, passives, items and sets added. */
  stats: StatValues;
  sets: readonly SetProgress[];
  health: number;
  maxHealth: number;
  state: Health;
}

export interface PartyCondition {
  members: readonly MemberCondition[];
  /** Share of the whole party's health that is left. */
  health: number;
  outlook: Outlook;
}

function passiveBonuses({ passives: ids, passiveTiers, disorders }: Cat): StatValues[] {
  const upgradable = ids.map((id, i) => {
    const info = PASSIVES[id];
    return (passiveTiers[i] ?? 1) > 1 ? (info?.upgradedStats ?? info?.stats) : info?.stats;
  });
  return [...upgradable, ...disorders.map((id) => PASSIVES[id]?.stats)].filter((stats) => stats !== undefined);
}

function statsInFight(cat: Cat, items: readonly string[], sets: readonly SetProgress[]): StatValues {
  const worn = [...items.map(describeItem), ...sets.filter(({ isActive }) => isActive)];
  const fromItems = worn.map(({ stats }) => stats).filter((stats) => stats !== undefined);
  const bonuses = [classBonuses(cat.className) ?? [], ...passiveBonuses(cat), ...fromItems];
  return cat.totalStats.map((value, stat) => bonuses.reduce((sum, bonus) => sum + (bonus[stat] ?? 0), value));
}

function stateOf(share: number): Health {
  if (share < CRITICAL) return 'critical';
  return share < HEALTHY ? 'hurt' : 'fine';
}

function examine(cat: Cat, member: PartyMember): MemberCondition {
  const sets = findSets(cat, member.items);
  const stats = statsInFight(cat, member.items, sets);
  const usual = Math.max(1, HEALTH_PER_CON * (stats[CON] ?? 0));
  // Losing CON on the way lowers what a cat can have, but not what it has.
  const maxHealth = Math.max(usual, member.health ?? 0);
  const health = member.health ?? maxHealth;
  return { cat, member, stats, sets, health, maxHealth, state: stateOf(health / maxHealth) };
}

function outlookOf(members: readonly MemberCondition[], health: number, lost: number): Outlook {
  const critical = members.filter(({ state }) => state === 'critical').length;
  if (2 * (critical + lost) >= members.length + lost) return 'bad';
  return critical + lost === 0 && health >= HEALTHY ? 'good' : 'mixed';
}

/** Works out how a party is holding up. `lost` is how many of the cats that set out are gone. */
export function examineParty(
  party: readonly PartyMember[],
  catsByKey: ReadonlyMap<number, Cat>,
  lost: number,
): PartyCondition {
  const members = party.flatMap((member) => {
    const cat = catsByKey.get(member.key);
    return cat ? [examine(cat, member)] : [];
  });
  const total = (pick: (member: MemberCondition) => number) => members.reduce((sum, member) => sum + pick(member), 0);
  const health = total((member) => member.health) / Math.max(1, total((member) => member.maxHealth));
  return { members, health, outlook: outlookOf(members, health, lost) };
}
