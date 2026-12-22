import type { Save } from '../core/model/save';
import { planRooms, type RoomPlan } from '../core/planning/rooms/planRooms';
import type { PlanWishes } from '../core/planning/rooms/setup';
import { planSevens } from '../core/planning/sevens/planSevens';
import { SaveReader } from '../core/save/saveReader';
import { byKey, findChanges, type SaveChanges } from './changes';
import type { JobName, Jobs, Reply, Request } from './protocol';

/* Reads saves and works out plans away from the page, so that it never stutters. */

const reader = new SaveReader();
let sent = byKey([]);
let latest: Save | undefined;
/** Where the last plan put each cat. Plans that are nearly as good don't replace it. */
let rooms: { campaignId: string; plan: RoomPlan } | undefined;

function read(bytes: Uint8Array): SaveChanges {
  latest = reader.read(bytes);
  const changes = findChanges(latest, sent);
  sent = byKey(latest.cats);
  return changes;
}

function latestSave(): Save {
  if (!latest) throw new Error('No save has been read yet');
  return latest;
}

function plan(wishes: PlanWishes): RoomPlan {
  const save = latestSave();
  const { campaignId } = save;
  const plan = planRooms(save, wishes, rooms?.campaignId === campaignId ? rooms.plan : undefined);
  rooms = { campaignId, plan };
  return plan;
}

function work(request: Request): Jobs[JobName]['result'] {
  switch (request.job) {
    case 'read':
      return read(request.input);
    case 'planRooms':
      return plan(request.input);
    case 'planSevens':
      return planSevens(latestSave(), request.input);
  }
}

function reply(request: Request): Reply {
  const { id } = request;
  try {
    return { id, result: work(request) };
  } catch (error) {
    return { id, error: error instanceof Error ? error.message : String(error) };
  }
}

self.onmessage = ({ data }: MessageEvent<Request>) => self.postMessage(reply(data));
