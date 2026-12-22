import { describe, expect, it } from 'vitest';
import { attraction, nightlyChance, twinChance, whyNoKittens } from '../../src/core/genetics/attraction';
import { birthRisk } from '../../src/core/genetics/birthRisk';
import { chanceOfHigher, forecastStats } from '../../src/core/genetics/kittenStats';
import { makeCat } from './makeCat';

const father = makeCat({ key: 1, gender: 'male' });
const mother = makeCat({ key: 2, gender: 'female' });
const withCharisma = (charisma: number) => [5, 5, 5, 5, 5, charisma, 5];

describe('attraction', () => {
  it('multiplies the charisma of one by the libido of the other', () => {
    expect(attraction(father, mother)).toBeCloseTo(0.15 * 5 * 0.5);
    expect(attraction(makeCat({ totalStats: withCharisma(10) }), { ...mother, libido: 1 })).toBeCloseTo(1.5);
  });

  it('favours a lover over any other cat', () => {
    const inLove = { ...mother, loverKey: father.key, loverAffinity: 0.25 };
    expect(attraction(father, inLove) / attraction(father, mother)).toBeCloseTo(1.25);
    expect(attraction(makeCat({ key: 3 }), inLove) / attraction(father, mother)).toBeCloseTo(0.75);
  });

  it('depends on the sexuality of the cat that is chosen, unless either is neutral', () => {
    const gay = { ...mother, sameSexAttraction: 1 };
    expect(attraction(father, gay)).toBeCloseTo(0);
    expect(attraction(makeCat({ key: 3, gender: 'female' }), gay)).toBeCloseTo(0.375);
    expect(attraction(makeCat({ key: 3, gender: 'unknown' }), gay)).toBeCloseTo(0.375);
  });
});

describe('whyNoKittens', () => {
  it('allows a male and a female, and a neutral cat with anyone', () => {
    const neutral = makeCat({ key: 3, gender: 'unknown' });
    for (const other of [mother, neutral]) expect(whyNoKittens(father, other)).toBeNull();
    expect(whyNoKittens(neutral, makeCat({ key: 4, gender: 'unknown' }))).toBeNull();
  });

  it('explains what stands in the way', () => {
    expect(whyNoKittens(father, makeCat({ key: 3 }))).toContain('same sex');
    expect(whyNoKittens(father, makeCat({ ...mother, name: 'Peter', disorders: ['EternalYouth'] }))).toContain('Peter');
  });

  it("only considers the father's side, whichever way round the cats are given", () => {
    const dull = { ...father, totalStats: withCharisma(0) };
    const dullMother = { ...mother, totalStats: withCharisma(0) };
    expect(whyNoKittens(dull, mother)).toContain('too little attracted');
    expect(whyNoKittens(mother, dull)).toContain('too little attracted');
    expect(whyNoKittens(father, dullMother)).toBeNull();
    expect(whyNoKittens(dullMother, father)).toBeNull();
  });
});

describe('nightlyChance', () => {
  it('gives each cat one move, of two rolls', () => {
    const roll = 0.375;
    expect(nightlyChance(father, mother, 0)).toBeCloseTo(roll ** 2 + (1 - roll) * roll ** 2);
  });

  it('grows with comfort, up to certainty', () => {
    expect(nightlyChance(father, mother, 30)).toBeCloseTo(0.75 ** 2 + 0.25 * 0.75 ** 2);
    expect(nightlyChance(father, mother, 100)).toBe(1);
  });

  it('is nothing in a miserable room', () => {
    expect(nightlyChance(father, mother, -10)).toBe(0);
  });
});

it('works out the chance of twins from both parents', () => {
  expect(twinChance({ ...father, fertility: 1.25 }, { ...mother, fertility: 1.2 })).toBeCloseTo(0.5);
});

describe('birthRisk', () => {
  it.each([
    [0, 0.02, 0],
    [0.05, 0.02, 0],
    [0.2, 0.02, 0.3],
    [0.25, 0.04, 0.375],
    [1, 0.34, 1],
  ])('follows the game for inbreeding of %d', (inbreeding, disorder, defect) => {
    const risk = birthRisk(inbreeding);
    expect(risk.disorder).toBeCloseTo(disorder);
    expect(risk.defect).toBeCloseTo(defect);
    expect(risk.any).toBeCloseTo(1 - (1 - disorder) * (1 - defect));
  });
});

describe('kitten stats', () => {
  it.each([[0, 0.5], [20, 0.5455], [100, 0.6667], [200, 0.75], [-100, 0.3333]])(
    'gives the higher stat the right chance at %d stimulation',
    (stimulation, chance) => expect(chanceOfHigher(stimulation)).toBeCloseTo(chance, 4),
  );

  it("forecasts each stat from both parents' stats at birth", () => {
    const strong = makeCat({ baseStats: [7, 5, 5, 5, 5, 5, 5] });
    expect(forecastStats(strong, mother, 100)[0]).toEqual({ low: 5, high: 7, expected: expect.closeTo(6.3333, 4) as number });
  });
});
