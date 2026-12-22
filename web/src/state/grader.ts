import { useMemo } from 'react';
import { type Grader, makeGrader, type Thresholds } from '../core/cats/grading';
import { memoizeLast } from '../core/memoizeLast';
import type { Save } from '../core/model/save';
import { rateHouse } from '../core/scoring/house';
import type { ScoringProfile } from '../core/scoring/setup';
import { useSaveStore } from './saveStore';
import { useProfile } from './scoringProfiles';
import { useSettingsStore } from './settingsStore';

/** Shared, so that every part of the page uses the same grader and the scores are worked out once. */
const findGrader = memoizeLast((thresholds: Thresholds, save: Save | null, profile: ScoringProfile): Grader => {
  if (thresholds.source === 'stats' || !save) return makeGrader(thresholds);
  return makeGrader(thresholds, new Map(rateHouse(save, profile).all.map(({ cat, total }) => [cat.key, total])));
});

/** Which cats stand out, by the player's own limits. */
export function useGrader(): Grader {
  const thresholds = useSettingsStore((state) => state.thresholds);
  const save = useSaveStore((state) => state.open?.save ?? null);
  const profile = useProfile();
  return useMemo(() => findGrader(thresholds, save, profile), [thresholds, save, profile]);
}
