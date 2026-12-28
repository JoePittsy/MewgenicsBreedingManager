import type { Cat, Mutation } from '../model/cat';
import { MUTATION_SLOTS } from '../mutations/slots';

export interface PartOdds {
  mutation: Mutation;
  chance: number;
}

type Part = Mutation | undefined;

function hasMutation(part: Part): boolean {
  return part !== undefined && !part.isDefect;
}

/**
 * Chance that a kitten gets this version of a body part rather than the other parent's. Stimulation favours
 * mutations over the rest, and anything over a defect, though inbreeding works against the latter.
 */
function chanceOfPart(part: Part, other: Part, stimulation: number, inbreeding: number): number {
  const againstDefects = stimulation - 2 * inbreeding * 100;
  const mutation = Number(hasMutation(part)) - Number(hasMutation(other));
  const healthy = Number(other?.isDefect ?? false) - Number(part?.isDefect ?? false);
  const bias = mutation * stimulation + healthy * againstDefects;
  const weight = 200 + Math.abs(mutation * stimulation) + Math.abs(healthy * againstDefects);
  return 0.5 + (0.5 * bias) / weight;
}

/** The mutation or defect on each body part, for parts that have one. */
function partsOf(cat: Cat): Map<string, Mutation> {
  return new Map([...cat.mutations, ...cat.defects].flatMap((part) => part.slots.map((slot) => [slot, part] as const)));
}

/**
 * Odds of inheriting each of the parents' mutations and birth defects. Paired parts are made to match by copying
 * a random side, so their chance is the average of the two. Leaves out the 1 in 55 chance of any part being redrawn.
 */
export function partOdds(a: Cat, b: Cat, stimulation: number, inbreeding: number): PartOdds[] {
  const [ofA, ofB] = [partsOf(a), partsOf(b)];
  const odds = new Map<string, PartOdds>();
  for (const { label, group } of MUTATION_SLOTS) {
    const sides = MUTATION_SLOTS.filter((slot) => slot.group === group).length;
    const [partA, partB] = [ofA.get(label), ofB.get(label)];
    const chanceOfA = chanceOfPart(partA, partB, stimulation, inbreeding);
    for (const [mutation, chance] of [[partA, chanceOfA], [partB, 1 - chanceOfA]] as const) {
      if (!mutation) continue;
      const key = `${group} ${mutation.id}`;
      const known = odds.get(key);
      odds.set(key, { mutation, chance: (known?.chance ?? 0) + chance / sides });
    }
  }
  return [...odds.values()];
}
