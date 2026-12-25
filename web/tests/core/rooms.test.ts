import { describe, expect, it } from 'vitest';
import type { RoomSummary } from '../../src/core/house/roomStats';
import type { Cat } from '../../src/core/model/cat';
import type { Save } from '../../src/core/model/save';
import { DEFAULT_GOALS } from '../../src/core/planning/goals';
import { modelHouse } from '../../src/core/planning/rooms/houseModel';
import { type Layout, layoutValue } from '../../src/core/planning/rooms/layoutValue';
import { forEachMatch, makeAttractionTable } from '../../src/core/planning/rooms/nightOdds';
import { expectedFights } from '../../src/core/planning/rooms/roomValue';
import { searchLayouts } from '../../src/core/planning/rooms/searchLayouts';
import { chooseUses, DEFAULT_ROOM_SETUP, type PlanWishes, type RoomSetup } from '../../src/core/planning/rooms/setup';
import { planRooms } from '../../src/core/planning/rooms/planRooms';
import { simulateNights } from '../../src/core/planning/rooms/simulateNights';
import { makeRandom } from '../../src/core/random';
import { makeCat } from './makeCat';

const random = makeRandom(7);
const between = (low: number, high: number) => low + (high - low) * random();

function makeCats(count: number, change: (i: number) => Partial<Cat> = () => ({})): Cat[] {
  return Array.from({ length: count }, (_, i) =>
    makeCat({
      key: i + 1,
      id: String(i + 1),
      gender: i % 2 ? 'female' : 'male',
      libido: between(0.3, 0.8),
      totalStats: [5, 5, 5, 5, 5, Math.floor(between(3, 9)), 5],
      ...change(i),
    }),
  );
}

function makeSave(cats: Cat[]): Save {
  return { campaignId: '', day: 9, cats, unreadable: [], furniture: [], unlockedRooms: ['Attic', 'Floor2_Large'] };
}

function wish(setup: Partial<RoomSetup> = {}, blocked: number[] = [], others: Partial<PlanWishes> = {}): PlanWishes {
  return {
    setup: { ...DEFAULT_ROOM_SETUP, ...setup },
    goals: DEFAULT_GOALS,
    mustBreed: new Set(),
    blocked: new Set(blocked),
    leaving: new Set(),
    pair: [],
    ...others,
  };
}

const makeRoom = (room: RoomSummary['room'], comfort: number, stimulation: number): RoomSummary => {
  return { room, cats: 0, furniture: 0, crowding: 0, stats: { comfort, stimulation, appeal: 0, health: 0, mutation: 0 } };
};

describe('which cats breed tonight', () => {
  it('follows from the two rolls when there are only two cats', () => {
    const table = makeAttractionTable(makeCats(2), () => true);
    const [x, y] = [table.values[1] as number, table.values[2] as number];
    const chance = (x * x + (1 - x) * y * y + y * y + (1 - y) * x * x) / 2;
    expect(simulateNights([0, 1], table, 0).get(2)).toBeCloseTo(chance, 1);
  });

  it.each([[2, 0], [4, 10], [5, 5], [8, 20], [12, -4]])('is estimated well for %i cats at comfort %i', (count, comfort) => {
    const cats = makeCats(count);
    const table = makeAttractionTable(cats, () => true);
    const all = cats.map((_, i) => i);
    const exact = simulateNights(all, table, comfort);
    const estimate = new Map<number, number>();
    forEachMatch(all, table, comfort, (a, b, chance) => estimate.set(a * count + b, chance));
    const add = (chances: Map<number, number>) => [...chances.values()].reduce((sum, chance) => sum + chance, 0);
    expect(add(estimate) / add(exact)).toBeGreaterThan(0.85);
    expect(add(estimate) / add(exact)).toBeLessThan(1.15);
    for (const [pair, chance] of estimate) expect(Math.abs(chance - (exact.get(pair) ?? 0))).toBeLessThan(0.08);
  });

  it('is nobody in a miserable room', () => {
    const pairs: number[] = [];
    forEachMatch([0, 1], makeAttractionTable(makeCats(2), () => true), -10, (a) => pairs.push(a));
    expect(pairs).toEqual([]);
    expect(simulateNights([0, 1], makeAttractionTable(makeCats(2), () => true), -10).size).toBe(0);
  });

  it('expects fewer fights in a comfortable room', () => {
    expect(expectedFights(4, 0)).toBeCloseTo(0.6);
    expect(expectedFights(4, 10)).toBe(0);
    expect(expectedFights(4, -100)).toBe(2);
    expect(expectedFights(1, -100)).toBe(0);
  });
});

describe('searching for a layout', () => {
  const everyLayout = (cats: number, rooms: number): Layout[] =>
    Array.from({ length: rooms ** cats }, (_, id) =>
      Int32Array.from({ length: cats }, (_, cat) => Math.floor(id / rooms ** cat) % rooms),
    );

  it.each([1, 2, 3])('finds the best of every possible layout, for house %i', () => {
    const cats = makeCats(8, (i) => ({
      room: 'Attic',
      parents: i < 4 ? [100, 101] : [null, null],
      baseStats: Array.from({ length: 7 }, () => Math.floor(between(3, 8))),
      haterKey: i === 5 ? 7 : null,
    }));
    const house = modelHouse(makeSave(cats), [makeRoom('Attic', 6, 20), makeRoom('Floor2_Large', 2, 5)], wish());
    const best = Math.max(...everyLayout(8, 2).map((layout) => layoutValue(house, layout, [])));
    expect(layoutValue(house, searchLayouts(house, []), [])).toBeCloseTo(best);
  });
});

describe('planning rooms', () => {
  it('uses the least suitable room as the spare one', () => {
    const rooms = [makeRoom('Attic', 0, 1), makeRoom('Floor2_Large', 0, 9), makeRoom('Floor1_Small', 5, 9)];
    const uses = chooseUses(rooms, { ...DEFAULT_ROOM_SETUP, rooms: { Floor1_Small: { use: 'leave', limit: null } } });
    expect([...uses.values()].map(({ use }) => use)).toEqual(['spare', 'allRound', 'leave']);
  });

  it('keeps enemies apart, couples together, and to the limit of a room', () => {
    const cats = makeCats(6, (i) => ({
      room: 'Attic',
      haterKey: i === 0 ? 2 : null,
      ...(i === 2 && { loverKey: 4, loverAffinity: 0.5 }),
      ...(i === 3 && { loverKey: 3, loverAffinity: 0.5 }),
    }));
    const { rooms } = planRooms(makeSave(cats), wish({ rooms: { Attic: { use: 'allRound', limit: 3 } } }));
    const roomOf = (key: number) => rooms.find((room) => room.cats.includes(key))?.id;
    expect(roomOf(1)).not.toBe(roomOf(2));
    expect(roomOf(3)).toBe(roomOf(4));
    expect(rooms.find(({ id }) => id === 'Attic')?.cats.length).toBeLessThanOrEqual(3);
  });

  it('keeps cats that should not breed away from the rest', () => {
    const cats = makeCats(2, () => ({ room: 'Attic' }));
    expect(planRooms(makeSave(cats), wish()).moves).toEqual([]);
    expect(planRooms(makeSave(cats), wish({}, [1])).moves).toHaveLength(1);
  });

  it('leaves out cats that are about to go, but counts them until they do', () => {
    const cats = makeCats(12, () => ({ room: 'Attic' }));
    const leaving = new Set([1, 2, 3, 4, 5, 6]);
    const plan = planRooms(makeSave(cats), wish({}, [], { leaving }));
    expect(plan.moves.filter(([key]) => leaving.has(key))).toEqual([]);
    expect(plan.rooms.flatMap((room) => room.cats).sort((x, y) => x - y)).toEqual([7, 8, 9, 10, 11, 12]);
    expect(plan.now).toEqual(planRooms(makeSave(cats), wish()).now);
  });

  it('puts the two cats to breed next in a room where they can, even if both are in a crowded one', () => {
    const cats = makeCats(40, (i) => ({ room: i < 36 ? 'Attic' : 'Floor2_Large' }));
    const { rooms } = planRooms(makeSave(cats), wish({}, [], { pair: [1, 2] }));
    const room = rooms.find((room) => room.cats.includes(1));
    expect(room?.cats).toContain(2);
    expect(room?.use).not.toBe('spare');
    const chanceOf = (pair: { a: number; b: number }) => pair.a + pair.b === 3;
    expect(room?.pairs.find(chanceOf)?.chance).toBeGreaterThan(0.1);
  });

  it('does not take the next pair as a sign that others fit what the player asked for', () => {
    const { planned } = planRooms(makeSave(makeCats(8)), wish({ minStats: 99 }, [], { pair: [1, 2] }));
    expect(planned.wanted).toBeGreaterThan(0.1);
    expect(planned.fitting).toBe(0);
  });

  it('keeps the next pair together until a kitten grows up, even if one loves another', () => {
    const cats = makeCats(6, (i) => ({
      room: i < 3 ? 'Attic' : 'Floor2_Large',
      isKitten: i === 0,
      ...(i === 1 && { loverKey: 3, loverAffinity: 0.5 }),
      ...(i === 2 && { loverKey: 2, loverAffinity: 0.5 }),
    }));
    const { rooms } = planRooms(makeSave(cats), wish({}, [], { pair: [1, 2] }));
    expect(rooms.find((room) => room.cats.includes(1))?.cats).toContain(2);
  });

  it('sticks to a plan while it is carried out', () => {
    const cats = makeCats(16, (i) => ({ room: i % 3 ? 'Attic' : 'Floor2_Large' }));
    const plan = planRooms(makeSave(cats), wish());
    expect(plan.moves.length).toBeGreaterThan(1);
    const [[moved, to] = [0, 'Attic'] as const, ...left] = plan.moves;
    const updated = cats.map((cat) => (cat.key === moved ? { ...cat, room: to } : cat));
    expect(planRooms(makeSave(updated), wish(), plan).moves).toEqual(left);
  });

  it('makes a new plan when the wishes change', () => {
    const cats = makeCats(8, () => ({ room: 'Attic' }));
    const plan = planRooms(makeSave(cats), wish());
    const blocked = planRooms(makeSave(cats), wish({}, [1, 2, 3, 4, 5, 6, 7, 8]), plan);
    expect(blocked.planned.unwanted).toBeLessThan(blocked.now.unwanted);
  });

  it('leaves out cats that are away or in a room to leave alone', () => {
    const cats = makeCats(4, (i) => ({ room: i < 2 ? 'Attic' : '', status: i < 2 ? 'house' : 'adventure' }));
    const plan = planRooms(makeSave(cats), wish({ rooms: { Attic: { use: 'leave', limit: null } } }));
    expect(plan.moves).toEqual([]);
    expect(plan.rooms.flatMap((room) => room.cats)).toEqual([]);
  });
});
