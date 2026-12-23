import type { Cat } from '../model/cat';

/** Differences smaller than this are not worth mentioning. */
export const LEAST_REASON = 0.02;
/** With less than this between them, two choices are about as good. */
const CLEAR_LEAD = 0.12;
/** The least weight for a second and a third mark. */
const [MEDIUM, LARGE] = [0.07, 0.16];
/**
 * What it costs to be a party of none, one, two or three cats. Three can do well, and the game even suggests it. With
 * two, one bad fight is the end, and fights are no easier for it.
 */
const SHORT_PARTY = [1, 0.7, 0.35, 0.08];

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

/** What a party loses by having so few cats. Nothing for a full one. */
export const costOfSize = (cats: number) => SHORT_PARTY[cats] ?? 0;

/** Adds everything up. The first choice is best when this is not below zero. */
export const leadOf = (weighed: readonly Weighed<unknown>[]) => weighed.reduce((sum, { weight }) => sum + weight, 0);

export const isClearLead = (lead: number) => Math.abs(lead) >= CLEAR_LEAD;

export interface Reason<Kind> {
  kind: Kind;
  /** Whether it speaks for what is advised, or against it. */
  isFor: boolean;
  size: Size;
  cats: readonly Cat[];
}

/** The answer to whether to do something. */
export interface Verdict<Kind> {
  isYes: boolean;
  /** False when there is little in it. */
  isClear: boolean;
  /** What speaks for the answer, then what speaks against it. The most important ones first. */
  reasons: readonly Reason<Kind>[];
}

/** Answers whether to do something, from what speaks for it (above zero) and against it (below). */
export function judge<Kind>(weighed: readonly Weighed<Kind>[]): Verdict<Kind> {
  const lead = leadOf(weighed);
  const direction = lead >= 0 ? 1 : -1;
  const reasons = weighed
    .filter(({ weight }) => Math.abs(weight) >= LEAST_REASON)
    .sort((a, b) => direction * (b.weight - a.weight))
    .map(({ kind, cats, weight }) => ({ kind, cats, isFor: weight * direction > 0, size: sizeOf(weight) }));
  return { isYes: lead >= 0, isClear: isClearLead(lead), reasons };
}
