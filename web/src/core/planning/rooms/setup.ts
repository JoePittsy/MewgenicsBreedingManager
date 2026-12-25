import { bestNursery, type RoomSummary } from '../../house/roomStats';
import type { RoomId } from '../../model/rooms';
import { GOAL_IDS, type Goals } from '../goals';

/** A goal to breed for, `spare` for cats that need not breed, or `leave` to keep out of the plan. */
export const ROOM_USES = [...GOAL_IDS, 'spare', 'leave'] as const;
export type RoomUse = (typeof ROOM_USES)[number];

export interface RoomChoice {
  use: RoomUse;
  /** Most cats to put in the room, or null for no limit. */
  limit: number | null;
}

export const AIMS = ['best', 'balanced', 'most'] as const;
/** Whether to go for good kittens or for many. */
export type Aim = (typeof AIMS)[number];

export interface RoomSetup {
  /** Rooms without a choice are given a use that suits them. */
  rooms: Partial<Readonly<Record<RoomId, RoomChoice>>>;
  aim: Aim;
  /** Highest risk of a new disorder or birth defect to breed on purpose, from 0 to 1. */
  maxRisk: number;
  /** Lowest total of a cat's stats at birth for breeding it on purpose. */
  minStats: number;
  /** Put cats that love each other in the same room. */
  keepsCouples: boolean;
}

export const DEFAULT_ROOM_SETUP: RoomSetup = {
  rooms: {},
  aim: 'balanced',
  maxRisk: 0.1,
  minStats: 0,
  keepsCouples: true,
};

/** What the player wants from a plan. Cats are given by key. */
export interface PlanWishes {
  setup: RoomSetup;
  goals: Goals;
  mustBreed: ReadonlySet<number>;
  blocked: ReadonlySet<number>;
  /** About to be donated or sent on an adventure, so not worth moving. */
  leaving: ReadonlySet<number>;
  /** The two cats to breed next, which must be together, or none. */
  pair: readonly number[];
}

/** The use of every room. Without a choice, the least suitable room is spare and the rest are for breeding. */
export function chooseUses(rooms: readonly RoomSummary[], { rooms: chosen }: RoomSetup): Map<RoomId, RoomChoice> {
  const ranked: RoomId[] = [];
  let left = rooms.filter(({ room }) => room !== '');
  while (left.length > 0) {
    const best = bestNursery(left) as RoomSummary;
    ranked.push(best.room as RoomId);
    left = left.filter((room) => room !== best);
  }
  const spare = ranked.length > 1 ? ranked.at(-1) : undefined;
  return new Map(
    rooms.flatMap(({ room }) => {
      if (room === '') return [];
      return [[room, chosen[room] ?? { use: room === spare ? 'spare' : 'allRound', limit: null }] as const];
    }),
  );
}
