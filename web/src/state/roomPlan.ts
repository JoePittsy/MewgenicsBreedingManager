import { useEffect, useMemo } from 'react';
import type { Cat } from '../core/model/cat';
import type { RoomId } from '../core/model/rooms';
import type { RoomPlan } from '../core/planning/rooms/planRooms';
import type { PlanWishes, RoomChoice, RoomSetup } from '../core/planning/rooms/setup';
import { planRooms } from '../worker/saveClient';
import { useBreedingMarks } from './breedingMarks';
import { createPlanStore, type PlanState } from './planStore';
import { useSaveStore } from './saveStore';
import { changeSetting, useSettingsStore } from './settingsStore';

const { useStore, ask } = createPlanStore(planRooms);

export function changeRoomSetup(change: Partial<RoomSetup>): void {
  changeSetting('roomSetup', { ...useSettingsStore.getState().roomSetup, ...change });
}

export function chooseRoom(room: RoomId, choice: RoomChoice): void {
  const { rooms } = useSettingsStore.getState().roomSetup;
  changeRoomSetup({ rooms: { ...rooms, [room]: choice } });
}

/** The best room for each cat. Follows the save, the player's marks, goals and setup. */
export function useRoomPlan(): PlanState<RoomPlan> {
  const save = useSaveStore((state) => state.open?.save);
  const setup = useSettingsStore((state) => state.roomSetup);
  const goals = useSettingsStore((state) => state.goals);
  const marks = useBreedingMarks();
  const wishes = useMemo((): PlanWishes => {
    const keysOf = (isMarked: (cat: Cat) => boolean) => new Set(save?.cats.filter(isMarked).map((cat) => cat.key));
    return { setup, goals, mustBreed: keysOf(marks.isMustBreed), blocked: keysOf(marks.isBlocked) };
  }, [save, setup, goals, marks]);
  useEffect(() => {
    if (save) ask(save.campaignId, wishes);
  }, [save, wishes]);
  return useStore();
}
