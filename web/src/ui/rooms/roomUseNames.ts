import type { Aim, RoomUse } from '../../core/planning/rooms/setup';

export const USE_NAMES: Record<RoomUse, string> = {
  allRound: 'All-round',
  melee: 'Melee',
  ranged: 'Ranged',
  magic: 'Magic',
  spare: 'Other cats',
  leave: 'Leave alone',
};

export const AIM_NAMES: Record<Aim, string> = {
  best: 'The best kittens',
  balanced: 'A bit of both',
  most: 'As many as possible',
};
