import { useMemo } from 'react';
import { memoizeLast } from '../core/memoizeLast';
import type { Save } from '../core/model/save';
import { countTraits, type TraitCount } from '../core/scoring/catTraits';
import type { CatScore } from '../core/scoring/catScore';
import type { ScoringProfile } from '../core/scoring/setup';
import type { ScoreView } from '../storage/scoreView';
import { listDetailed, listSimple } from '../core/scoring/house';
import { useSaveStore } from './saveStore';
import { useProfile } from './scoringProfiles';
import { useSettingsStore } from './settingsStore';

const NO_SCORES: readonly CatScore[] = [];
const NO_TRAITS: readonly TraitCount[] = [];

const listScores = memoizeLast((save: Save, profile: ScoringProfile, mode: ScoreView['mode']) =>
  mode === 'detailed' ? listDetailed(save, profile) : listSimple(save, profile),
);

/** The scores to list, by the profile and the kind of scoring in use. Empty if they are not needed. */
export function useScores(isNeeded = true): readonly CatScore[] {
  const save = useSaveStore((state) => state.open?.save);
  const profile = useProfile();
  const mode = useSettingsStore((state) => state.scoreView.mode);
  return save && isNeeded ? listScores(save, profile, mode) : NO_SCORES;
}

/** Every cat's score by its key. */
export function useScoreTotals(isNeeded: boolean): ReadonlyMap<number, number> {
  const scores = useScores(isNeeded);
  return useMemo(() => new Map(scores.map(({ cat, total }) => [cat.key, total])), [scores]);
}

const findTraits = memoizeLast(({ cats }: Save) => countTraits(cats.filter((cat) => cat.status === 'house')));

/** Every trait that a cat in the house has. */
export function useHouseTraits(): readonly TraitCount[] {
  const save = useSaveStore((state) => state.open?.save);
  return save ? findTraits(save) : NO_TRAITS;
}
