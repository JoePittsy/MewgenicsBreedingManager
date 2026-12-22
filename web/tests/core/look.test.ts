import { describe, expect, it } from 'vitest';
import { LOOK_PARTS, paletteRow, partLook } from '../../src/core/look/look';
import { SaveReader } from '../../src/core/save/saveReader';
import { readSample } from '../golden/samples';

const { cats } = new SaveReader().read(readSample('1085cats.sav'));

describe('readLook', () => {
  it('reads the same body part ids as the mutations', () => {
    const ids: Record<string, string> = { body: 'body', head: 'head', tail: 'tail', mouth: 'mouth' };
    const mutations = cats.flatMap(({ look, mutations }) =>
      mutations.flatMap(({ group, id }) => (ids[group] ? [{ id, look: partLook(look, group as 'body').art }] : [])),
    );
    expect(mutations.length).toBeGreaterThan(20);
    expect(mutations.every(({ id, look }) => id === look)).toBe(true);
  });

  it('leaves out parts that a cat was born without', () => {
    const missing = cats.flatMap(({ look, defects }) =>
      defects.filter(({ id, group }) => id === 0xffff_fffe && group === 'tail').map(() => partLook(look, 'tail').art),
    );
    expect(missing.every((art) => art === 0)).toBe(true);
  });

  it('keeps every number small', () => {
    expect(cats.every(({ look }) => look.length === 1 + LOOK_PARTS.length * 3 && Math.max(...look) <= 0xffff)).toBe(true);
    expect(cats.every(({ look }) => paletteRow(look) < 256)).toBe(true);
  });
});
