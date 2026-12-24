import type { Aim, RoomUse } from '../../core/planning/rooms/setup';

export const USE_NAMES: Record<RoomUse, string> = {
  allRound: 'All-round kittens',
  melee: 'Melee kittens',
  ranged: 'Ranged kittens',
  magic: 'Magic kittens',
  spare: 'Cats not breeding',
  leave: 'Leave as it is',
};

export const AIM_NAMES: Record<Aim, string> = {
  best: 'Best kittens',
  balanced: 'Balanced',
  most: 'Most kittens',
};
