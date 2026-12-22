import { describe, expect, it } from 'vitest';
import { summariseRooms } from '../../src/core/house/roomStats';
import { DEFAULT_GOALS } from '../../src/core/planning/goals';
import { modelHouse } from '../../src/core/planning/rooms/houseModel';
import { layoutValue } from '../../src/core/planning/rooms/layoutValue';
import { searchLayouts } from '../../src/core/planning/rooms/searchLayouts';
import { DEFAULT_ROOM_SETUP } from '../../src/core/planning/rooms/setup';
import { SaveReader } from '../../src/core/save/saveReader';
import { readExpected, readSample, SAMPLE_NAMES } from '../golden/samples';

const PREFERENCES = { wishes: [], keepsCouples: true };

describe.each(SAMPLE_NAMES)('%s', (name) => {
  it('beats both the current layout and the one the desktop app suggests', () => {
    const save = new SaveReader().read(readSample(name));
    const wishes = { setup: DEFAULT_ROOM_SETUP, goals: DEFAULT_GOALS, mustBreed: new Set<number>(), blocked: new Set<number>() };
    const house = modelHouse(save, summariseRooms(save), wishes);
    const { layout } = readExpected(name);
    const desktop = Int32Array.from(house.cats, ({ key }) => house.rooms.findIndex(({ id }) => id === layout[key]));
    expect(Math.min(...desktop)).toBeGreaterThanOrEqual(0);
    const value = layoutValue(house, searchLayouts(house, PREFERENCES), PREFERENCES);
    expect(value).toBeGreaterThan(layoutValue(house, desktop, PREFERENCES));
    expect(value).toBeGreaterThan(layoutValue(house, house.home, PREFERENCES));
  });
});
