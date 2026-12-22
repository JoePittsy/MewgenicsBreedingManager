import { useEffect } from 'react';
import type { Conditions } from '../core/breeding/pair';
import { memoizeLast } from '../core/memoizeLast';
import type { Save } from '../core/model/save';
import type { SevensPlan, SevensWishes } from '../core/planning/sevens/planSevens';
import type { BreedingMarks } from '../core/recommendations/keepers';
import { planSevens } from '../worker/saveClient';
import { useBreedingMarks } from './breedingMarks';
import { useBreedingConditions } from './breedingRoom';
import { usePlannerStore } from './plannerStore';
import { createPlanStore, type PlanState } from './planStore';
import { useSaveStore } from './saveStore';

const { useStore, ask } = createPlanStore(planSevens);

const listWishes = memoizeLast(
  (save: Save, conditions: Conditions, maxRisk: number, { isBlocked }: BreedingMarks): SevensWishes => {
    return { conditions, maxRisk, blocked: new Set(save.cats.filter(isBlocked).map((cat) => cat.key)) };
  },
);

/** How to breed cats that are 7 in every stat. Follows the save, the chosen room and the player's marks. */
export function useSevensPlan(): PlanState<SevensPlan> {
  const save = useSaveStore((state) => state.open?.save);
  const conditions = useBreedingConditions();
  const maxRisk = usePlannerStore((state) => state.maxRisk);
  const marks = useBreedingMarks();
  useEffect(() => {
    if (save) ask(save.campaignId, listWishes(save, conditions, maxRisk, marks));
  }, [save, conditions, maxRisk, marks]);
  return useStore();
}
