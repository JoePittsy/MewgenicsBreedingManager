import type { Ratings } from '../ratings';
import type { Scope, Subject } from '../scope';
import type { Weights } from '../weights';

/** Points given or taken, and what for. */
export interface Reason {
  points: number;
  text: string;
}

/** How a cat does on one thing. */
export interface Finding {
  /** What was looked at, such as the cat's age. Null when there is nothing to show. */
  value: string | number | null;
  reasons: readonly Reason[];
}

export interface Case {
  subject: Subject;
  scope: Scope;
  /** Average risk with every partner in scope, from 0 to 1. Null when the cat has none. */
  risk: number | null;
  weights: Weights;
  ratings: Ratings;
}

export type Criterion = (about: Case) => Finding;

/** The reason as a list, which is empty when it makes no difference to the score. */
export function reasonFor(points: number, text: string): Reason[] {
  return points === 0 ? [] : [{ points, text }];
}

/** How many cats have something, counting this cat too if it is not in scope. */
export function sharedBy(holders: number, { isInScope }: Subject): number {
  return Math.max(isInScope ? holders : holders + 1, 1);
}
