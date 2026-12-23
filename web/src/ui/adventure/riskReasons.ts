import type { PartyCondition } from '../../core/adventure/condition';
import { findHealing, type RiskKind } from '../../core/adventure/risk';
import type { Reason, Verdict } from '../../core/adventure/weighing';
import type { Adventure } from '../../core/model/adventure';
import { counted, listNames, percent } from '../shared/format';
import type { ListedReason } from './ReasonList';

export interface Outing {
  party: PartyCondition;
  adventure: Adventure;
}

/** A few words, and then the cats or things that it is down to. */
type Wording = [title: string, detail: string];

export const catNames = ({ cats }: Reason<unknown>) => listNames(cats.map(({ name }) => name));

function describeHaul({ coins, food, furnitureBoxes, backpack }: Adventure): string {
  const parts: [number, string, string][] = [
    [coins, 'coin', 'coins'],
    [food, 'food', 'food'],
    [furnitureBoxes, 'box', 'boxes'],
    [backpack.length, 'item', 'items'],
  ];
  return listNames(parts.filter(([count]) => count > 0).map(([count, one, many]) => counted(count, one, many)));
}

/** Each is a fact that reads as well for taking a risk as for playing it safe. */
export function describeRisk(reason: Reason<RiskKind>, isYes: boolean, { party, adventure }: Outing): Wording {
  switch (reason.kind) {
    case 'health':
      return [reason.isFor === isYes ? 'Good health' : 'Low health', percent(party.health)];
    case 'critical':
      return ['Badly hurt', catNames(reason)];
    case 'small':
      return [`Only ${counted(party.members.length, 'cat', 'cats')}`, ''];
    case 'healing':
      return ['Healing to hand', listNames([...new Set(findHealing(party, adventure).map(({ name }) => name))])];
    case 'keeper':
      return ['Too good to lose', catNames(reason)];
    case 'haul':
      return ['Haul to lose', describeHaul(adventure)];
  }
}

export function listReasons<Kind>({ reasons }: Verdict<Kind>, describe: (reason: Reason<Kind>) => Wording): ListedReason[] {
  return reasons.map((reason) => {
    const [title, detail] = describe(reason);
    return { mark: reason.isFor ? 'plus' : 'minus', size: reason.size, title, detail };
  });
}
