import type { Save } from '../core/model/save';
import { planRooms, type RoomPlan } from '../core/planning/rooms/planRooms';
import type { PlanWishes } from '../core/planning/rooms/setup';
import { planSevens } from '../core/planning/sevens/planSevens';
import { SaveReader } from '../core/save/saveReader';
import { byKey, findChanges, type SaveChanges } from './changes';
import { answerWith } from './link';
import type { CatRoom, SaveJobs } from './protocol';

/* Reads saves and works out plans away from the page, so that it never stutters. */

const reader = new SaveReader();
let sent = byKey([]);
let latest: Save | undefined;
/** Where the last plan put each cat. Plans that are nearly as good don't replace it. */
let rooms: { campaignId: string; plan: RoomPlan } | undefined;

function show(save: Save): SaveChanges {
  latest = save;
  const changes = findChanges(latest, sent);
  sent = byKey(latest.cats);
  return changes;
}

function latestSave(): Save {
  if (!latest) throw new Error('No save has been read yet');
  return latest;
}

/** Puts cats where they are in the game, which only saves now and then. */
function moveCats(moves: readonly CatRoom[]): SaveChanges {
  const save = latestSave();
  const rooms = new Map(moves);
  const cats = save.cats.map((cat) => {
    const room = cat.status === 'house' ? rooms.get(cat.key) : undefined;
    return room === undefined ? cat : { ...cat, room };
  });
  return show({ ...save, cats });
}

function plan(wishes: PlanWishes): RoomPlan {
  const save = latestSave();
  const { campaignId } = save;
  const plan = planRooms(save, wishes, rooms?.campaignId === campaignId ? rooms.plan : undefined);
  rooms = { campaignId, plan };
  return plan;
}

answerWith<SaveJobs>((request) => {
  switch (request.job) {
    case 'read':
      return show(reader.read(request.input));
    case 'moveCats':
      return moveCats(request.input);
    case 'planRooms':
      return plan(request.input);
    case 'planSevens':
      return planSevens(latestSave(), request.input);
  }
});
