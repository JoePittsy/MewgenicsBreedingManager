import { describe, expect, it } from 'vitest';
import { chanceOfHigher } from '../../src/core/genetics/kittenStats';
import type { Cat } from '../../src/core/model/cat';
import type { Save } from '../../src/core/model/save';
import { STATS } from '../../src/core/model/stats';
import { type BreedingLine, planSevens, type SevensWishes } from '../../src/core/planning/sevens/planSevens';
import { countSevens, hasAll, sevensOf, statsIn } from '../../src/core/planning/sevens/sevens';
import { makeRandom } from '../../src/core/random';
import { SaveReader } from '../../src/core/save/saveReader';
import { readSample, SAMPLE_NAMES } from '../golden/samples';
import { makeCat } from './makeCat';

const WISHES: SevensWishes = { conditions: { stimulation: 50, comfort: 5 }, maxRisk: 0.2, blocked: new Set() };

function makeSave(cats: Cat[]): Save {
  return { campaignId: '', day: 9, cats, unreadable: [], furniture: [], unlockedRooms: ['Attic'], adventure: null };
}

/** A cat with 7 in the given stats and 4 in the rest. */
function cat(key: number, gender: Cat['gender'], sevens: string, change: Partial<Cat> = {}): Cat {
  const baseStats = STATS.map((stat) => (sevens.includes(stat) ? 7 : 4));
  return makeCat({ key, id: String(key), gender, baseStats, totalStats: STATS.map(() => 7), libido: 0.5, ...change });
}

const plan = (cats: Cat[], wishes: Partial<SevensWishes> = {}) => planSevens(makeSave(cats), { ...WISHES, ...wishes });

describe('sets of stats at 7', () => {
  it('can be read, counted and compared', () => {
    const set = sevensOf(cat(1, 'male', 'STR CHA LCK'));
    expect(statsIn(set)).toEqual(['STR', 'CHA', 'LCK']);
    expect(countSevens(set)).toBe(3);
    expect(hasAll(set, sevensOf(cat(2, 'male', 'CHA')))).toBe(true);
    expect(hasAll(set, sevensOf(cat(2, 'male', 'CHA DEX')))).toBe(false);
  });
});

describe('planning perfect cats', () => {
  it('breeds two cats that have every stat between them', () => {
    const { lines, missing } = plan([cat(1, 'male', 'STR DEX CON INT SPD CHA'), cat(2, 'female', 'CON INT SPD CHA LCK')]);
    expect(missing).toEqual([]);
    expect(lines).toHaveLength(1);
    expect(lines[0]?.steps).toHaveLength(1);
    // Three stats that only one of them has, and no disorder.
    expect(lines[0]?.steps[0]).toMatchObject({ needs: STATS, sex: null });
    expect(lines[0]?.steps[0]?.chance).toBeCloseTo(0.6 ** 3 * 0.98);
  });

  it('works through a kitten of the right sex when it takes three cats', () => {
    const cats = [cat(1, 'male', 'STR DEX CON'), cat(2, 'female', 'INT SPD'), cat(3, 'male', 'CHA LCK')];
    const [line] = plan(cats).lines;
    const last = line?.steps.at(-1);
    expect(line?.reaches).toEqual(STATS);
    expect(line?.steps.length).toBeGreaterThan(1);
    expect(last?.parents.some((parent) => 'step' in parent)).toBe(true);
    for (const { sex, parents } of line?.steps ?? []) if (sex) expect(parents).toHaveLength(2);
  });

  it('names stats that nobody has, and goes for the rest', () => {
    const { missing, lines } = plan([cat(1, 'male', 'STR DEX CON'), cat(2, 'female', 'INT SPD')]);
    expect(missing).toEqual(['CHA', 'LCK']);
    expect(lines[0]?.reaches).toEqual(['STR', 'DEX', 'CON', 'INT', 'SPD']);
  });

  it('breeds perfect cats with each other', () => {
    const all = STATS.join(' ');
    const { perfect, lines } = plan([cat(1, 'male', all), cat(2, 'female', all), cat(3, 'female', 'STR')]);
    expect(perfect).toEqual([1, 2]);
    expect(lines[0]?.steps[0]).toMatchObject({ parents: [{ cat: 1 }, { cat: 2 }] });
    expect(lines[0]?.steps[0]?.chance).toBeCloseTo(0.98);
  });

  it('leaves out blocked cats, close family and cats that would not be interested', () => {
    const [a, b] = [cat(1, 'male', 'STR DEX CON INT'), cat(2, 'female', 'INT SPD CHA LCK')];
    expect(plan([a, b]).lines).toHaveLength(1);
    expect(plan([a, b], { blocked: new Set([2]) }).lines).toEqual([]);
    expect(plan([{ ...a, parents: [8, 9] }, { ...b, parents: [8, null] }]).lines).toEqual([]);
    const third = cat(3, 'female', 'LCK', { sexuality: 'gay', sameSexAttraction: 1 });
    const { lines } = plan([a, cat(2, 'female', 'SPD CHA'), third]);
    for (const { steps } of lines) {
      for (const { parents } of steps) if (parents.some((parent) => 'step' in parent)) expect(parents).not.toContainEqual({ cat: 3 });
    }
  });
});

/** Carries out a line, drawing each kitten by chance. Returns the nights it took. */
function carryOut({ steps }: BreedingLine, sevens: ReadonlyMap<number, number>, random: () => number): number {
  const done: { sevens: number }[] = [];
  let nights = 0;
  const higher = chanceOfHigher(WISHES.conditions.stimulation);
  for (const { parents, needs, sex, risk, nightly } of steps) {
    const [a, b] = parents.map((parent) => ('cat' in parent ? sevens.get(parent.cat) : done[parent.step]?.sevens) ?? 0);
    for (let isRight = false; !isRight; ) {
      nights++;
      if (random() >= nightly || random() < risk || (sex && random() < 0.5)) continue;
      isRight = needs.every((stat) => {
        const has = [a, b].filter((set) => statsIn(set as number).includes(stat)).length;
        return has === 2 || (has === 1 && random() < higher);
      });
    }
    nights += 2;
    done.push({ sevens: STATS.reduce((set, stat, i) => (needs.includes(stat) ? set | (1 << i) : set), 0) });
  }
  return nights;
}

describe.each(SAMPLE_NAMES)('%s', (name) => {
  const save = new SaveReader().read(readSample(name));
  const byKey = new Map(save.cats.map((cat) => [cat.key, cat]));
  const sevens = new Map(save.cats.map((cat) => [cat.key, sevensOf(cat)]));
  const { lines } = planSevens(save, WISHES);

  it('gives lines that can be carried out in the time they say', () => {
    expect(lines.length).toBeGreaterThan(0);
    const random = makeRandom(5);
    for (const line of lines) {
      const times = Array.from({ length: 2000 }, () => carryOut(line, sevens, random));
      const average = times.reduce((sum, nights) => sum + nights, 0) / times.length;
      expect(average / line.nights).toBeGreaterThan(0.93);
      expect(average / line.nights).toBeLessThan(1.07);
    }
  });

  it('only uses living cats, each in one line, and keeps to the risk limit', () => {
    const used = lines.map(({ steps }) => {
      const cats = steps.flatMap(({ parents }) => parents.flatMap((parent) => ('cat' in parent ? [parent.cat] : [])));
      return [...new Set(cats)];
    });
    expect(new Set(used.flat()).size).toBe(used.flat().length);
    expect(used.flat().every((key) => byKey.get(key)?.status !== 'gone')).toBe(true);
    expect(lines.flatMap(({ steps }) => steps).every(({ risk }) => risk <= WISHES.maxRisk)).toBe(true);
    expect(lines.every(({ nights }, i) => i === 0 || nights >= (lines[i - 1]?.nights ?? 0) - 1e-9)).toBe(true);
  });
});
