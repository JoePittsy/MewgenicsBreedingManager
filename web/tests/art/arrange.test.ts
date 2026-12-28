import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { arrange } from '../../src/art/arrange';
import type { ArtIndex } from '../../src/art/artIndex';
import { decodePalette } from '../../src/art/recolour';
import { LOOK_PARTS, paletteRow, partLook } from '../../src/core/look/look';
import { SaveReader } from '../../src/core/save/saveReader';
import { readSample } from '../golden/samples';

const DATA = new URL('../../src/art/data/', import.meta.url);
const index = JSON.parse(readFileSync(new URL('index.json', DATA), 'utf8')) as ArtIndex;
const { cats } = new SaveReader().read(readSample('202cats.sav'));

/** Every part drawn with artwork number 1, except for those given. */
function makeLook(changes: Partial<Record<(typeof LOOK_PARTS)[number], [number, number, number]>> = {}): number[] {
  return [0, ...LOOK_PARTS.flatMap((part) => changes[part] ?? [1, 1, 0])];
}

describe('arrange', () => {
  it('draws the head over the body, and the face over the head', () => {
    const parts = arrange(index, makeLook());
    expect(parts).toHaveLength(LOOK_PARTS.length);
    const headFill = index.kinds.head.frames[1]?.[0];
    expect(parts.findIndex(({ layers }) => layers[0]?.drawing === headFill)).toBe(8);
  });

  it('mirrors the right ear and eyebrow', () => {
    expect(arrange(index, makeLook()).filter(({ matrix }) => matrix[0] === -1)).toHaveLength(2);
  });

  it('leaves out missing parts', () => {
    expect(arrange(index, makeLook({ tail: [0, 0, 0], earLeft: [0, 5, 0] }))).toHaveLength(LOOK_PARTS.length - 2);
  });

  it('paints patterns and scars only on the part itself', () => {
    const [part] = arrange(index, makeLook({ tail: [0, 0, 0], legRight: [1, 3, 2] }));
    expect(part?.layers.map(({ isClipped }) => isClipped)).toEqual([false, true, true, false]);
    expect(part?.layers.map(({ isCoat }) => isCoat)).toEqual([true, false, false, false]);
  });

  it('has artwork for the cats in a real save', () => {
    const complete = cats.filter(({ look }) => {
      const wanted = LOOK_PARTS.filter((part) => partLook(look, part).art > 0);
      return arrange(index, look).length === wanted.length;
    });
    expect(complete.length / cats.length).toBeGreaterThan(0.95);
  });
});

describe('the artwork files', () => {
  it('hold every shape that the index lists', () => {
    index.packs.forEach((first, pack) => {
      const size = index.sizes.slice(first, index.packs[pack + 1]).reduce((sum, bytes) => sum + bytes, 0);
      expect(readFileSync(new URL(`${pack}.bin`, DATA)).length).toBe(size);
    });
    expect(existsSync(new URL(`${index.packs.length}.bin`, DATA))).toBe(false);
    expect(index.greys).toHaveLength(index.sizes.length);
  });

  it('have a palette row for every cat', () => {
    const rows = decodePalette(index.palette).length / 48;
    expect(cats.every(({ look }) => paletteRow(look) < rows)).toBe(true);
  });
});
