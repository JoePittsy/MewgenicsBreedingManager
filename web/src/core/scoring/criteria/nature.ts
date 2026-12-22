import { GENDER_LETTERS } from '../../cats/labels';
import { personalityLevel } from '../../cats/traitLevels';
import { type Criterion, reasonFor } from './criterion';

/** Days over the limit before the points are given once more. */
const AGE_STEP = 3;

export const judgeAge: Criterion = ({ subject: { age }, weights: { oldAge, oldFrom } }) => {
  const over = age === null ? 0 : age - oldFrom;
  const times = over > 0 ? Math.ceil(over / AGE_STEP) : 0;
  return { value: age, reasons: reasonFor(oldAge * times, `Age ${age}, which is ${over} over the limit`) };
};

export const judgeSex: Criterion = ({ subject: { cat }, weights }) => ({
  value: GENDER_LETTERS[cat.gender],
  reasons: cat.gender === 'unknown' ? reasonFor(weights.unknownSex, 'Can breed with either sex') : [],
});

export const judgeSexuality: Criterion = ({ subject: { cat }, weights }) => {
  const points = { straight: 0, bi: weights.bi, gay: weights.gay }[cat.sexuality];
  return { value: cat.sexuality, reasons: reasonFor(points, cat.sexuality === 'gay' ? 'Gay' : 'Bi') };
};

export const judgeLibido: Criterion = ({ subject: { cat }, weights }) => {
  const level = personalityLevel(cat.libido);
  const points = { low: weights.lowLibido, high: weights.highLibido }[level] ?? 0;
  return { value: level, reasons: reasonFor(points, level === 'high' ? 'High libido' : 'Low libido') };
};

export const judgeAggression: Criterion = ({ subject: { cat }, weights }) => {
  const level = personalityLevel(cat.aggression);
  const points = { low: weights.lowAggression, high: weights.highAggression }[level] ?? 0;
  return { value: level, reasons: reasonFor(points, level === 'high' ? 'High aggression' : 'Low aggression') };
};
