import type { Cat } from '../model/cat';

/** A living cat and the cat it loves. */
export interface Couple {
  lover: Cat;
  loved: Cat;
  isMutual: boolean;
  livesTogether: boolean;
}

function byRelationship(x: Couple, y: Couple): number {
  return (
    Number(y.isMutual) - Number(x.isMutual) ||
    Number(x.livesTogether) - Number(y.livesTogether) ||
    x.lover.name.localeCompare(y.lover.name)
  );
}

/** Lists who loves whom. A mutual couple is listed once. Mutual couples come first, and those living apart before others. */
export function findCouples(catsByKey: ReadonlyMap<number, Cat>): Couple[] {
  const couples: Couple[] = [];
  for (const lover of catsByKey.values()) {
    const loved = catsByKey.get(lover.loverKey ?? -1);
    if (!loved || lover.status === 'gone') continue;
    const isMutual = loved.loverKey === lover.key && loved.status !== 'gone';
    if (isMutual && loved.key < lover.key) continue;
    couples.push({ lover, loved, isMutual, livesTogether: lover.room !== '' && lover.room === loved.room });
  }
  return couples.sort(byRelationship);
}
