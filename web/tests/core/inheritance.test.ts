import { describe, expect, it } from 'vitest';
import { type Heirloom, inheritanceOf } from '../../src/core/breeding/inheritance';
import type { Cat } from '../../src/core/model/cat';
import { makeCat, makeMutation } from './makeCat';

function chances(heirlooms: readonly Heirloom[]): Record<string, number> {
  return Object.fromEntries(heirlooms.map(({ name, chance }) => [name, Number(chance.toFixed(4))]));
}

function inherit(a: Partial<Cat>, b: Partial<Cat>, stimulation: number, inbreeding = 0) {
  return inheritanceOf(makeCat({ key: 1, ...a }), makeCat({ key: 2, gender: 'female', ...b }), stimulation, inbreeding);
}

describe('active abilities', () => {
  it('get two attempts, each with a random parent and a random ability of theirs', () => {
    const { abilities } = inherit({ abilities: ['BasicMelee', 'Block'] }, { abilities: ['BasicMelee', 'Swat', 'Spit'] }, 0);
    const chance = (pick: number) => Number((1 - (1 - 0.2 * pick) * (1 - 0.02 * pick)).toFixed(4));
    expect(Object.values(chances(abilities))).toEqual([chance(0.5), chance(0.25), chance(0.25)]);
  });

  it('never include the basic attack, and lose their upgrades', () => {
    const { abilities } = inherit({ abilities: ['BasicMelee', 'Block2'] }, { abilities: ['BasicMelee', 'Block'] }, 32);
    expect(chances(abilities)).toEqual({ Block: 1 });
  });

  it('are never inherited when stimulation is too low', () => {
    expect(inherit({ abilities: ['BasicMelee', 'Block'] }, {}, -10).abilities).toEqual([]);
  });
});

describe('passives', () => {
  it('come more often from the only parent with a class passive', () => {
    const fromClass = inherit({ passives: ['One'], passiveTiers: [1] }, { passives: ['Lucky'], passiveTiers: [1] }, 95);
    const [first, second] = fromClass.passives;
    expect((first?.chance ?? 0) + (second?.chance ?? 0)).toBeCloseTo(1);
    expect(first?.chance).toBeCloseTo(0.975);
  });

  it('are certain with an upgraded Skill Share, unless another takes their place', () => {
    const sharer = { passives: ['SkillShare', 'Lucky'], passiveTiers: [2, 1] };
    expect(chances(inherit(sharer, {}, 0).passives)).toEqual({ Lucky: 1 });
    const { passives } = inherit(sharer, { passives: ['Leader'], passiveTiers: [1] }, 0);
    expect(passives.map(({ chance }) => chance)).toEqual([expect.closeTo(0.975), expect.closeTo(0.025)]);
  });

  it('never include an ordinary Skill Share', () => {
    expect(inherit({ passives: ['SkillShare'], passiveTiers: [1] }, {}, 100).passives).toEqual([]);
  });
});

it('gives each parent a 15% chance to pass on one of its disorders', () => {
  const { disorders } = inherit({ disorders: ['Anxiety', 'Vegan'] }, { disorders: ['Anxiety'] }, 100);
  expect(disorders.map(({ chance }) => chance)).toEqual([expect.closeTo(1 - 0.925 * 0.85), expect.closeTo(0.075)]);
});

describe('body parts', () => {
  const tail = makeMutation({ group: 'tail', id: 400, name: 'Good Tail', slots: ['Tail'] });
  const badTail = makeMutation({ group: 'tail', id: 700, name: 'Bad Tail', slots: ['Tail'], isDefect: true });

  it.each([[0, 0.5], [100, 0.6667], [200, 0.75], [-100, 0.3333]])(
    'pass on a mutation at %d stimulation',
    (stimulation, chance) => {
      expect(inherit({ mutations: [tail] }, {}, stimulation).mutations[0]?.chance).toBeCloseTo(chance, 4);
    },
  );

  it('pass on more defects the more inbred the kitten is', () => {
    expect(inherit({ defects: [badTail] }, {}, 50, 0).defects[0]?.chance).toBeCloseTo(0.4);
    expect(inherit({ defects: [badTail] }, {}, 50, 0.25).defects[0]?.chance).toBeCloseTo(0.5);
    expect(inherit({ defects: [badTail] }, {}, 0, 0.5).defects[0]?.chance).toBeCloseTo(0.6667, 4);
  });

  it('weigh a mutation against a defect', () => {
    const { mutations, defects } = inherit({ mutations: [tail] }, { defects: [badTail] }, 100);
    expect(mutations[0]?.chance).toBeCloseTo(0.75);
    expect(defects[0]?.chance).toBeCloseTo(0.25);
  });

  it('are certain when both parents have the same one, and halved when only one side has it', () => {
    expect(inherit({ mutations: [tail] }, { mutations: [tail] }, 0).mutations[0]?.chance).toBe(1);
    const leftEar = makeMutation({ group: 'ears', id: 401, name: 'Ear', slots: ['Left Ear'] });
    expect(inherit({ mutations: [leftEar] }, {}, 0).mutations[0]?.chance).toBeCloseTo(0.25);
  });
});
