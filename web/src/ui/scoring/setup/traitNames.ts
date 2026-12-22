import type { TraitKind } from '../../../core/scoring/catTraits';
import type { Rating } from '../../../core/scoring/ratings';

export const KIND_NAMES: Record<TraitKind, string> = {
  ability: 'Abilities',
  passive: 'Passives',
  disorder: 'Disorders',
  mutation: 'Mutations',
  defect: 'Birth defects',
};

export const RATING_NAMES: Record<Rating, string> = { top: 'Top', good: 'Good', neutral: 'Neutral', bad: 'Bad' };
