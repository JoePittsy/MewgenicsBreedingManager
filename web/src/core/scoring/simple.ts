import { inbreedingLevel, personalityLevel } from '../cats/traitLevels';
import type { Cat } from '../model/cat';
import { sumStats } from '../model/stats';
import { type CatScore, toCatScore } from './catScore';
import { ratedTraitsOf } from './catTraits';
import { type Finding, reasonFor } from './criteria/criterion';
import type { SimpleSetup } from './setup';

function judgeLevel(value: string, points: Readonly<Record<string, number>>, name: string): Finding {
  return { value, reasons: reasonFor(points[value] ?? 0, `${name}: ${value}`) };
}

function judgeCount(count: number, each: number, name: string): Finding {
  return { value: count, reasons: reasonFor(count * each, `${name}: ${count}`) };
}

function judgeTraits(cat: Cat, points: SimpleSetup['traits']): Finding {
  const wanted = ratedTraitsOf(cat).filter(({ key }) => points[key]);
  return {
    value: wanted.map(({ name }) => name).join(', '),
    reasons: wanted.flatMap(({ key, name }) => reasonFor(points[key] ?? 0, name)),
  };
}

/** Adds up a set number of points for each thing a cat has, whatever the other cats are like. */
export function scoreSimply(cat: Cat, { points, traits }: SimpleSetup): CatScore {
  // A neutral cat can breed with either sex, so its sexuality makes no difference.
  const sexuality = cat.gender === 'unknown' ? '' : cat.sexuality;
  return toCatScore(cat, {
    stats: judgeCount(sumStats(cat.baseStats), points.perStat, 'Stat total'),
    traits: judgeTraits(cat, traits),
    inbreeding: judgeLevel(inbreedingLevel(cat.inbreeding), points.inbreeding, 'Inbreeding'),
    libido: judgeLevel(personalityLevel(cat.libido), points.libido, 'Libido'),
    aggression: judgeLevel(personalityLevel(cat.aggression), points.aggression, 'Aggression'),
    passives: judgeCount(cat.passives.length, points.perPassive, 'Passives'),
    abilities: judgeCount(Math.max(cat.abilities.length - 1, 0), points.perExtraAbility, 'Extra abilities'),
    sexuality: judgeLevel(sexuality, points.sexuality, 'Sexuality'),
  });
}
