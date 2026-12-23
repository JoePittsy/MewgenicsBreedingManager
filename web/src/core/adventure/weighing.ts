import type { Cat } from '../model/cat';

/** Differences smaller than this are not worth mentioning. */
export const LEAST_REASON = 0.02;
/** With less than this between them, two choices are about as good. */
const CLEAR_LEAD = 0.12;
/** The least weight for a second and a third mark. */
const [MEDIUM, LARGE] = [0.07, 0.16];

/** How much something matters to a choice, from a little to a lot. */
export type Size = 1 | 2 | 3;

/** Something that speaks for one of two choices when its weight is above zero, and for the other one when below. */
export interface Weighed<Kind> {
  kind: Kind;
  weight: number;
  /** The ones that it is down to. */
  cats: readonly Cat[];
}

export function sizeOf(weight: number): Size {
  if (Math.abs(weight) >= LARGE) return 3;
  return Math.abs(weight) >= MEDIUM ? 2 : 1;
}

/** Adds everything up. The first choice is best when this is not below zero. */
export const leadOf = (weighed: readonly Weighed<unknown>[]) => weighed.reduce((sum, { weight }) => sum + weight, 0);

export const isClearLead = (lead: number) => Math.abs(lead) >= CLEAR_LEAD;
