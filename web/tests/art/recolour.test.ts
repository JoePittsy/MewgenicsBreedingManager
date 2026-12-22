import { describe, expect, it } from 'vitest';
import { type Paint, recolour } from '../../src/art/recolour';

/** One row of colours, where colour 1 is (10, 11, 12), colour 2 is (20, 21, 22) and so on. */
const palette = Uint8Array.from({ length: 48 }, (_, i) => Math.floor(i / 3) * 10 + (i % 3));

function paint(pixel: number[], changes: Partial<Paint> = {}): number[] {
  const data = Uint8ClampedArray.from(pixel);
  recolour({ data, width: 1, height: 1 }, { palette, row: 0, greys: [], isCoat: false, ...changes });
  return [...data];
}

describe('recolour', () => {
  it('swaps the greys for colours of the palette', () => {
    expect(paint([17, 17, 17, 255], { greys: [17, 102] })).toEqual([10, 11, 12, 255]);
    expect(paint([102, 102, 102, 128], { greys: [17, 102] })).toEqual([60, 61, 62, 128]);
  });

  it('blends the soft edge between two greys', () => {
    const [red] = paint([60, 60, 60, 255], { greys: [17, 102] });
    expect(red).toBeGreaterThan(30);
    expect(red).toBeLessThan(40);
  });

  it('uses the nearest grey beyond the darkest and lightest', () => {
    expect(paint([5, 5, 5, 255], { greys: [17] })).toEqual([10, 11, 12, 255]);
    expect(paint([250, 250, 250, 255], { greys: [17] })).toEqual([10, 11, 12, 255]);
  });

  it('paints the bare coat over green, but only on a coat', () => {
    expect(paint([0, 255, 0, 255], { isCoat: true })).toEqual([30, 31, 32, 255]);
    expect(paint([0, 85, 0, 255], { isCoat: true })).toEqual([15, 16, 16, 255]);
    expect(paint([0, 255, 0, 255])).toEqual([0, 255, 0, 255]);
  });

  it('leaves other colours alone', () => {
    expect(paint([200, 90, 90, 255], { greys: [17], isCoat: true })).toEqual([200, 90, 90, 255]);
  });
});
