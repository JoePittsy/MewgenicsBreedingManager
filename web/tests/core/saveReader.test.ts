import { describe, expect, it } from 'vitest';
import { SaveReader } from '../../src/core/save/saveReader';
import { SqliteDatabase } from '../../src/core/sqlite/database';
import { readSample } from '../golden/samples';

describe('SaveReader', () => {
  it.each([
    ['4000cats.sav', '4000cats new.sav'],
    ['27cats.sav', '202cats.sav'],
    ['202cats.sav', '27cats.sav'],
  ])('reads %s then %s the same as reading the second one alone', (earlier, later) => {
    const reader = new SaveReader();
    reader.read(readSample(earlier));
    expect(reader.read(readSample(later))).toEqual(new SaveReader().read(readSample(later)));
  });

  it('gives saves of one playthrough the same campaign id, and other playthroughs a different one', () => {
    const idOf = (name: string) => new SaveReader().read(readSample(name)).campaignId;
    expect(idOf('27cats.sav')).toBe(idOf('202cats.sav'));
    expect(idOf('27cats.sav')).not.toBe(idOf('50.sav'));
  });

  it('reports a damaged cat and still reads the others', () => {
    const bytes = readSample('27cats.sav').slice();
    const healthy = new SaveReader().read(bytes);
    new SqliteDatabase(bytes).forEachRow('cats', (key, [, data]) => {
      if (key === 5) (data as Uint8Array).fill(0, 20); // Rows are views, so this damages the file itself.
    });

    const damaged = new SaveReader().read(bytes);
    expect(damaged.unreadable).toEqual([{ key: 5, reason: 'Corrupt LZ4 block' }]);
    expect(damaged.cats).toHaveLength(healthy.cats.length - 1);
  });

  it('rejects a file that is not a save', () => {
    expect(() => new SaveReader().read(new Uint8Array(500))).toThrow('not a Mewgenics save');
  });
});
