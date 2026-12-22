import { STATS } from '../../model/stats';
import { type Criterion, reasonFor, sharedBy } from './criterion';

const CHARISMA = STATS.indexOf('CHA');
const LOW_CHARISMA = 4;

/** Ranked among the different totals in scope, so one outstanding cat does not make the rest look alike. */
export const judgeTotal: Criterion = ({ subject: { total }, scope: { totals }, weights }) => {
  if (totals.length === 0) return { value: total, reasons: [] };
  const lower = totals.filter((other) => other < total).length;
  const others = totals.includes(total) ? totals.length - 1 : totals.length;
  const share = others === 0 ? 1 : lower / others;
  const text = `Stat total of ${total}, where the cats in scope have ${totals[0]} to ${totals.at(-1)}`;
  return { value: total, reasons: reasonFor(weights.statTotal * share, text) };
};

export const judgeRareSevens: Criterion = ({ subject, scope, weights: { rareSeven, rareUpTo } }) => {
  const sevens = STATS.map((stat, i) => ({ stat, i })).filter(({ i }) => subject.sevens & (1 << i));
  const reasons = sevens.flatMap(({ stat, i }) => {
    const holders = sharedBy(scope.sevenHolders[i] ?? 0, subject);
    if (holders === 1) return reasonFor(rareSeven * 2, `Only cat with a 7 in ${stat}`);
    const points = holders <= rareUpTo ? rareSeven : (rareSeven * rareUpTo) / holders;
    return reasonFor(points, `One of ${holders} cats with a 7 in ${stat}`);
  });
  return { value: sevens.map(({ stat }) => stat).join(', '), reasons };
};

export const judgeHighStats: Criterion = ({ subject: { stats }, weights: { highStat, highFrom } }) => {
  const count = stats.filter((value) => value >= highFrom).length;
  return { value: count, reasons: reasonFor(highStat * count, `Stats of ${highFrom} or more: ${count}`) };
};

export const judgeOutclassed: Criterion = ({ subject, scope, weights: { outclassed, outclassedBy } }) => {
  const { sevens } = subject;
  const isBetter = (other: number) => other !== sevens && (other & sevens) === sevens;
  const better = sevens ? scope.subjects.filter((other) => other.isInScope && isBetter(other.sevens)).length : 0;
  const points = outclassed * Math.min(better / Math.max(outclassedBy, 1), 1);
  return { value: better, reasons: reasonFor(points, `Cats with the same 7s and more: ${better}`) };
};

export const judgeCharisma: Criterion = ({ subject: { stats }, weights: { lowCharisma } }) => {
  const charisma = stats[CHARISMA] ?? 0;
  const times = charisma === LOW_CHARISMA ? 1 : Number(charisma < LOW_CHARISMA) * 2;
  return { value: charisma, reasons: reasonFor(lowCharisma * times, `Low charisma of ${charisma}`) };
};
