import type { Family } from '../family/family';
import { mutualAttraction } from '../genetics/attraction';
import { birthRisk } from '../genetics/birthRisk';
import { chanceOfHigher, TOP_STAT } from '../genetics/kittenStats';
import type { Cat } from '../model/cat';

/** What the room gives the pair. */
export interface Conditions {
  stimulation: number;
  comfort: number;
}

/** Just enough to compare pairs, since a big house has tens of thousands of them. */
export interface Pair {
  a: Cat;
  b: Cat;
  /** How inbred their kittens would be, from 0 to 1. */
  inbreeding: number;
  /** Chance that a kitten has a new disorder or birth defect. */
  risk: number;
  /** Higher is better. Only useful for comparing pairs. */
  score: number;
}

const BIG_GAP = 2;
const FULL_ATTRACTION = 0.4;

function average(a: number | null, b: number | null): number {
  return ((a ?? 0.5) + (b ?? 0.5)) / 2;
}

/** Rates the kittens a pair would have: good stats, few surprises, low risk and easy-going parents. */
export function rateKittens(a: Cat, b: Cat, stimulation: number, risk: number): number {
  const chance = chanceOfHigher(stimulation);
  let expected = 0;
  let beyondTop = 0;
  let unevenness = 0;
  for (let i = 0; i < a.baseStats.length; i++) {
    const [one, other] = [a.baseStats[i] as number, b.baseStats[i] as number];
    const gap = Math.abs(one - other);
    const high = Math.max(one, other);
    expected += high - gap * (1 - chance);
    if (high > TOP_STAT) beyondTop += 0.5;
    if (gap > BIG_GAP) unevenness += gap * 2;
  }
  const manners = 1 - average(a.aggression, b.aggression) + average(a.libido, b.libido);
  return (expected / a.baseStats.length + beyondTop) * (1 - risk / 2) - unevenness + manners * 2.5;
}

export function assessPair(a: Cat, b: Cat, family: Family, stimulation: number): Pair {
  const inbreeding = family.inbreedingOfKittens(a, b);
  const risk = birthRisk(inbreeding).any;
  // A pair that rarely gets round to it is worth up to half as much.
  const eagerness = Math.min(mutualAttraction(a, b) / FULL_ATTRACTION, 1);
  return { a, b, inbreeding, risk, score: rateKittens(a, b, stimulation, risk) * (0.5 + 0.5 * eagerness) };
}
