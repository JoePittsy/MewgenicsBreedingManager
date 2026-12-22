import { useMemo } from 'react';
import { memoizeLast } from '../core/memoizeLast';
import type { Save } from '../core/model/save';
import { countTraits, type TraitCount } from '../core/scoring/catTraits';
import type { CatScore } from '../core/scoring/catScore';
import { listDetailed, listSimple } from '../core/scoring/house';
import { useSaveStore } from './saveStore';
import { useProfile } from './scoringProfiles';
import { useSettingsStore } from './settingsStore';

const NO_SCORES: readonly CatScore[] = [];
const NO_TRAITS: readonly TraitCount[] = [];

/** The scores to list, by the profile and the kind of scoring in use. */
export function useScores(): readonly CatScore[] {
  const save = useSaveStore((state) => state.open?.save);
  const profile = useProfile();
  const mode = useSettingsStore((state) => state.scoreView.mode);
  return useMemo(() => {
    if (!save) return NO_SCORES;
    return mode === 'detailed' ? listDetailed(save, profile) : listSimple(save, profile);
  }, [save, profile, mode]);
}

const findTraits = memoizeLast(({ cats }: Save) => countTraits(cats.filter((cat) => cat.status === 'house')));

/** Every trait that a cat in the house has. */
export function useHouseTraits(): readonly TraitCount[] {
  const save = useSaveStore((state) => state.open?.save);
  return save ? findTraits(save) : NO_TRAITS;
}
