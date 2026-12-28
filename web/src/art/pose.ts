import type { LookPart } from '../core/look/look';
import type { Point } from './artIndex';

/** As canvases take it: x' = ax + cy + e and y' = bx + dy + f. */
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

interface PosedPart {
  part: LookPart;
  matrix: Matrix;
}

/** How the game stands a cat still, back to front. The face goes on the head, which comes last. */
export const BODY_POSE: readonly PosedPart[] = [
  { part: 'tail', matrix: [0.9991, 0.0005, -0.0004, 0.9991, -41.3, -58] },
  { part: 'legRight', matrix: [1, 0, -0.0743, 0.9967, -25.85, -33.2] },
  { part: 'armRight', matrix: [1, 0, 0, 1, 35.75, -34.4] },
  { part: 'body', matrix: [0.9999, 0.0045, -0.0175, 0.9997, 8.45, -58.6] },
  { part: 'legLeft', matrix: [1, 0, -0.1392, 0.9893, -37.95, -33] },
  { part: 'armLeft', matrix: [1, 0, 0, 1, 22.1, -33.4] },
];

export const HEAD_POSITION: Point = [44, -90.1];
/** The game places eyebrows this far above the eyes. Measured from its pictures, as its files don't say. */
export const BROW_HEIGHT = 13;
