import { ratedTraitsOf } from '../catTraits';
import { ratingOf } from '../ratings';
import type { Weights } from '../weights';
import { type Criterion, type Reason, reasonFor, sharedBy } from './criterion';

/** Works in whole percentages, as that is what the player sees and sets. */
export const judgeRisk: Criterion = ({ risk, weights: { safeGenes, safeUpTo, riskyGenes, riskScale } }) => {
  if (risk === null) return { value: null, reasons: [] };
  const percent = Math.round(risk * 100);
  const over = percent - safeUpTo;
  const text = `Average risk of ${percent}% with the cats in scope`;
  const points = over > 0 ? (riskyGenes * over * riskScale) / 100 : safeGenes;
  return { value: percent, reasons: reasonFor(points, text) };
};

function judgeTrait(name: string, rating: 'top' | 'good' | 'bad', holders: number, weights: Weights): Reason[] {
  if (rating === 'bad') return reasonFor(weights.badTrait, `Unwanted: ${name}`);
  const worth = rating === 'top' ? weights.topTrait : weights.goodTrait;
  if (holders === 1) return reasonFor(worth * 2, `Only cat with ${name}`);
  return reasonFor(worth / holders, `One of ${holders} cats with ${name}`);
}

export const judgeTraits: Criterion = ({ subject, scope, weights, ratings }) => {
  const names: string[] = [];
  const reasons = ratedTraitsOf(subject.cat).flatMap(({ key, name }) => {
    const rating = ratingOf(ratings, key);
    if (rating === undefined || rating === 'neutral') return [];
    names.push(name);
    return judgeTrait(name, rating, sharedBy(scope.traitHolders.get(key) ?? 0, subject), weights);
  });
  return { value: names.join(', '), reasons };
};
