import { useEffect, useMemo } from 'react';
import type { SevensPlan, SevensWishes } from '../core/planning/sevens/planSevens';
import { planSevens } from '../worker/saveClient';
import { useBreedingMarks } from './breedingMarks';
import { useBreedingConditions } from './breedingRoom';
import { usePlannerStore } from './plannerStore';
import { createPlanStore, type PlanState } from './planStore';
import { useSaveStore } from './saveStore';

const { useStore, ask } = createPlanStore(planSevens);

/** How to breed cats that are 7 in every stat. Follows the save, the chosen room and the player's marks. */
export function useSevensPlan(): PlanState<SevensPlan> {
  const save = useSaveStore((state) => state.open?.save);
  const conditions = useBreedingConditions();
  const maxRisk = usePlannerStore((state) => state.maxRisk);
  const { isBlocked } = useBreedingMarks();
  const wishes = useMemo((): SevensWishes => {
    return { conditions, maxRisk, blocked: new Set(save?.cats.filter(isBlocked).map((cat) => cat.key)) };
  }, [save, conditions, maxRisk, isBlocked]);
  useEffect(() => {
    if (save) ask(save.campaignId, wishes);
  }, [save, wishes]);
  return useStore();
}
