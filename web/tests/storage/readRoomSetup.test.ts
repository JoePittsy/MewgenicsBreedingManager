import { describe, expect, it } from 'vitest';
import { DEFAULT_ROOM_SETUP, type RoomSetup } from '../../src/core/planning/rooms/setup';
import { readGoals } from '../../src/storage/readGoals';
import { readRoomSetup } from '../../src/storage/readRoomSetup';
import { DEFAULT_GOALS } from '../../src/core/planning/goals';

describe('reading what each room is for', () => {
  it('returns what was stored', () => {
    const setup: RoomSetup = {
      rooms: { Attic: { use: 'melee', limit: 4 }, Floor1_Small: { use: 'leave', limit: null } },
      aim: 'most',
      maxRisk: 0.5,
      minStats: 30,
      keepsCouples: false,
    };
    expect(readRoomSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
  });

  it('uses the usual setup for anything missing or unknown', () => {
    expect(readRoomSetup(undefined)).toEqual(DEFAULT_ROOM_SETUP);
    const rooms = { Attic: { use: 'party' }, Shed: { use: 'melee' }, Floor1_Large: { use: 'magic', limit: -1 } };
    expect(readRoomSetup({ rooms, aim: 'none' })).toEqual({
      ...DEFAULT_ROOM_SETUP,
      rooms: { Floor1_Large: { use: 'magic', limit: null } },
    });
  });
});

describe('reading breeding goals', () => {
  it('returns what was stored and fills in the rest', () => {
    const melee = { wishes: { 'ability:Swat': 10, 'disorder:Blind': -5 }, stats: [] };
    expect(readGoals({ melee })).toEqual({ ...DEFAULT_GOALS, melee });
  });

  it('leaves out wishes and stats that make no sense', () => {
    const goal = { wishes: { a: 'lots', b: 0, c: 99, d: 5 }, stats: ['STR', 'WIT'] };
    expect(readGoals({ magic: goal }).magic).toEqual({ wishes: { d: 5 }, stats: ['STR'] });
  });
});
