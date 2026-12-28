import { describe, expect, it } from 'vitest';
import { findGreys } from '../../scripts/catArt/images';
import type { ArtIndex, KindArt } from '../../src/art/artIndex';
import art from '../../src/art/data/index.json';

const { kinds } = art as unknown as ArtIndex;

/** Pixels in one grey, one for each strength. */
const inGrey = (grey: number, strengths: readonly number[]) =>
  Uint8Array.from(strengths.flatMap((strength) => [grey, grey, grey, strength]));

describe('findGreys', () => {
  it('ignores the soft edge of a shape', () => {
    const edge = inGrey(200, Array(10).fill(90));
    expect(findGreys(Uint8Array.from([...inGrey(17, Array(50).fill(255)), ...edge]))).toEqual([17]);
  });

  it('finds the grey of a marking that fades out all over', () => {
    const fading = Array.from({ length: 200 }, (_, i) => i);
    expect(findGreys(inGrey(68, fading))).toEqual([68]);
    expect(findGreys(inGrey(68, [...fading, 255]))).toEqual([68]);
  });
});

describe('the cat artwork', () => {
  /** The first shape under a pattern, and its top left corner. */
  const under = ({ patterns }: KindArt, id: number) => patterns[id]?.slice(0, 3);

  it('lays plain blocks under the whole of a part', () => {
    const block = under(kinds.head, 1);
    expect(block?.slice(1)).toEqual([-123, -108]);
    expect(under(kinds.ear, 1)).toEqual(block);
  });

  it('keeps the fill of a head inside its outline when only the outline says where it goes', () => {
    const [fill, outline] = kinds.head.frames[68] ?? [[], []];
    expect(outline.slice(1)).toEqual(fill.slice(1));
  });
});
