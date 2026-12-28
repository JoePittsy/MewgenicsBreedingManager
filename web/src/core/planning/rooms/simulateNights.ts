import { makeRandom } from '../../random';
import type { AttractionTable } from './nightOdds';

const NIGHTS = 4000;

function shuffle(cats: number[], random: () => number): void {
  for (let i = cats.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cats[i], cats[j]] = [cats[j] as number, cats[i] as number];
  }
}

/** Picks a free roommate, favouring those that the cat is attracted to. Returns -1 if there are none. */
function pickPartner(chooser: number, cats: readonly number[], table: AttractionTable, roll: number): number {
  const { size, values, isFree } = table;
  const likingOf = (cat: number) => (values[chooser * size + cat] as number) * (isFree[cat] as number);
  let left = 0;
  for (const cat of cats) left += likingOf(cat);
  left *= roll;
  for (const cat of cats) {
    left -= likingOf(cat);
    if (left < 0) return cat;
  }
  return -1;
}

/** One night: each cat in turn picks a free roommate and needs two lucky rolls. Winning the first takes both out. */
function playNight(order: readonly number[], table: AttractionTable, eagerness: number, random: () => number): number[] {
  const { size, values, isFree } = table;
  const matches: number[] = [];
  for (const cat of order) isFree[cat] = 1;
  for (const chooser of order) {
    if (isFree[chooser] === 0) continue;
    const partner = pickPartner(chooser, order, table, random());
    const chance = partner === -1 ? 0 : (values[chooser * size + partner] as number) * eagerness;
    if (random() >= chance) continue;
    isFree[chooser] = isFree[partner] = 0;
    if (random() < chance) matches.push(Math.max(chooser, partner) * size + Math.min(chooser, partner));
  }
  return matches;
}

/**
 * Finds how likely each two cats in a room are to breed tonight, by playing out very many nights by the rules on the
 * game's wiki. The result is by position in the attraction table, with the higher cat as the row.
 */
export function simulateNights(cats: readonly number[], table: AttractionTable, comfort: number): Map<number, number> {
  const chances = new Map<number, number>();
  const eagerness = Math.sqrt(Math.max(1 + 0.1 * comfort, 0));
  if (eagerness === 0) return chances;
  const random = makeRandom(1);
  const order = [...cats];
  for (let night = 0; night < NIGHTS; night++) {
    shuffle(order, random);
    for (const match of playNight(order, table, eagerness, random)) {
      chances.set(match, (chances.get(match) ?? 0) + 1 / NIGHTS);
    }
  }
  return chances;
}
