import { memoizeLast } from '../core/memoizeLast';
import type { Cat } from '../core/model/cat';
import type { RoomId } from '../core/model/rooms';
import type { Save } from '../core/model/save';
import type { Goals } from '../core/planning/goals';
import type { RoomPlan } from '../core/planning/rooms/planRooms';
import type { PlanWishes, RoomChoice, RoomSetup } from '../core/planning/rooms/setup';
import { parentsIn, type SevensPlan } from '../core/planning/sevens/planSevens';
import type { BreedingMarks } from '../core/recommendations/keepers';
import { planRooms } from '../worker/saveClient';
import { useBreedingMarks } from './breedingMarks';
import { type Leaving, useLeaving } from './leaving';
import { createPlanStore, type PlanState } from './planStore';
import { useSaveStore } from './saveStore';
import { changeSetting, useSettingsStore } from './settingsStore';
import { useSevensPlan } from './sevensPlan';

const { usePlan } = createPlanStore(planRooms);

export function changeRoomSetup(change: Partial<RoomSetup>): void {
  changeSetting('roomSetup', { ...useSettingsStore.getState().roomSetup, ...change });
}

export function chooseRoom(room: RoomId, choice: RoomChoice): void {
  const { rooms } = useSettingsStore.getState().roomSetup;
  changeRoomSetup({ rooms: { ...rooms, [room]: choice } });
}

const listWishes = memoizeLast((save: Save, setup: RoomSetup, goals: Goals, marks: BreedingMarks) => {
  const keysOf = (isMarked: (cat: Cat) => boolean) => new Set(save.cats.filter(isMarked).map((cat) => cat.key));
  return { setup, goals, mustBreed: keysOf(marks.isMustBreed), blocked: keysOf(marks.isBlocked) };
});

type OwnWishes = ReturnType<typeof listWishes>;

/** Makes the plan agree with everything else that the site tells the player to do. */
const addAdvice = memoizeLast((wishes: OwnWishes, leaving: Leaving, sevens: SevensPlan | null): PlanWishes => {
  const [step] = sevens?.lines[0]?.steps ?? [];
  const keys = [...leaving.donate, ...leaving.adventure].map(({ key }) => key);
  return { ...wishes, leaving: new Set(keys), pair: step ? parentsIn(step) : [] };
});

/** The best room for each cat. Follows the save, the player's marks, goals and setup, and the other recommendations. */
export function useRoomPlan(): PlanState<RoomPlan> {
  const save = useSaveStore((state) => state.open?.save);
  const setup = useSettingsStore((state) => state.roomSetup);
  const goals = useSettingsStore((state) => state.goals);
  const marks = useBreedingMarks();
  const leaving = useLeaving();
  const sevens = useSevensPlan();
  const wishes = save && !sevens.isWorking ? addAdvice(listWishes(save, setup, goals, marks), leaving, sevens.plan) : null;
  return usePlan(save, wishes);
}
