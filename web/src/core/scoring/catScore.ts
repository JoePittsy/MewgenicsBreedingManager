import type { Cat } from '../model/cat';
import type { Finding } from './criteria/criterion';

export interface CatScore {
  cat: Cat;
  /** By the id of the column they belong to. */
  findings: Readonly<Record<string, Finding>>;
  /** The points of each finding. */
  points: Readonly<Record<string, number>>;
  total: number;
}

export function addUp(findings: Readonly<Record<string, Finding>>): Pick<CatScore, 'points' | 'total'> {
  const points: Record<string, number> = {};
  let total = 0;
  for (const [id, { reasons }] of Object.entries(findings)) {
    let sum = 0;
    for (const reason of reasons) sum += reason.points;
    points[id] = sum;
    total += sum;
  }
  return { points, total };
}

export function toCatScore(cat: Cat, findings: Readonly<Record<string, Finding>>): CatScore {
  return { cat, findings, ...addUp(findings) };
}

/** The most points, given or taken, that anything in a list is worth. At least 1, so it is safe to divide by. */
export function largest(points: readonly number[]): number {
  return points.reduce((most, value) => Math.max(most, Math.abs(value)), 0) || 1;
}
