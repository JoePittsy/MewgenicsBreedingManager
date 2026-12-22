import type { Save } from '../core/model/save';
import { planRooms, type RoomPlan } from '../core/planning/rooms/planRooms';
import type { PlanWishes } from '../core/planning/rooms/setup';
import { SaveReader } from '../core/save/saveReader';
import { byKey, findChanges, type SaveChanges } from './changes';
import type { Reply, Request } from './protocol';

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

function plan(wishes: PlanWishes): RoomPlan {
  if (!latest) throw new Error('No save has been read yet');
  const { campaignId } = latest;
  const plan = planRooms(latest, wishes, rooms?.campaignId === campaignId ? rooms.plan : undefined);
  rooms = { campaignId, plan };
  return plan;
}

function work(request: Request): Reply {
  const { id } = request;
  try {
    return { id, result: request.job === 'read' ? read(request.input) : plan(request.input) };
  } catch (error) {
    return { id, error: error instanceof Error ? error.message : String(error) };
  }
}

self.onmessage = ({ data }: MessageEvent<Request>) => self.postMessage(work(data));
