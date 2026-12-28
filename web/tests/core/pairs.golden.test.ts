import { describe, expect, it } from 'vitest';
import { isGoodMatch } from '../../src/core/breeding/match';
import { rateKittens } from '../../src/core/breeding/pair';
import { isAgeless } from '../../src/core/cats/age';
import { Family } from '../../src/core/family/family';
import { whyNoKittens } from '../../src/core/genetics/attraction';
import { birthRisk } from '../../src/core/genetics/birthRisk';
import { summariseRoom } from '../../src/core/house/roomStats';
import type { Cat } from '../../src/core/model/cat';
import type { RoomId } from '../../src/core/model/rooms';
import { SaveReader } from '../../src/core/save/saveReader';
import { readExpected, readSample, SAMPLE_NAMES } from '../golden/samples';

const STIMULATION = 50;

describe.each(SAMPLE_NAMES)('%s', (name) => {
  const save = new SaveReader().read(readSample(name));
  const { cats } = save;
  const expected = readExpected(name);
  const byKey = new Map(cats.map((cat) => [cat.key, cat]));
  const samples = Object.entries(expected.pairs).map(([key, rows]) => ({ cat: byKey.get(Number(key)) as Cat, rows }));

  it('scores pairs as the desktop app does', () => {
    const family = new Family(cats);
    const assess = (a: Cat, b: Cat): number[] => {
      const risk = birthRisk(family.inbreedingOfKittens(a, b)).any;
      const { cats: shared, recent } = family.sharedAncestors(a, b);
      return [b.key, rateKittens(a, b, STIMULATION, risk), risk * 100, shared.length, recent];
    };
    for (const { cat, rows } of samples) {
      const actual = rows.flatMap(([key]) => assess(cat, byKey.get(key) as Cat));
      const wanted = rows.flat();
      const differences = actual.map((value, i) => Math.abs(value - (wanted[i] as number)));
      expect(Math.max(0, ...differences)).toBeLessThan(1e-5);
    }
  });

  it('matches the same cats, apart from where the desktop app guesses at attraction', () => {
    for (const { cat, rows } of samples) {
      const partners = new Set(rows.map(([key]) => key));
      for (const other of cats) {
        if (other === cat || other.status === 'gone' || isGoodMatch(cat, other) === partners.has(other.key)) continue;
        // It pairs cats the game turns down, and never two gay cats, though the game now and then allows it.
        if (partners.has(other.key)) expect(whyNoKittens(cat, other)).toMatch(/not attracted|never grows up/);
        else expect([cat.sexuality, other.sexuality]).toEqual(['gay', 'gay']);
      }
    }
  });

  it('adds up the same room stats', () => {
    for (const [room, stats] of Object.entries(expected.rooms)) {
      const { Comfort, Stimulation, Appeal, Health, Evolution } = stats;
      // The desktop app leaves out what cats that never age add to their room.
      const ageless = cats.filter((cat) => cat.status === 'house' && cat.room === room && isAgeless(cat)).length;
      const extra = room === '' ? 0 : ageless;
      expect(summariseRoom(room as RoomId, save).stats).toEqual({
        comfort: (Comfort ?? 0) + extra,
        stimulation: (Stimulation ?? 0) + extra,
        appeal: (Appeal ?? 0) + extra,
        health: Health,
        mutation: Evolution,
      });
    }
  });
});
