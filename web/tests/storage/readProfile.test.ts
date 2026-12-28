import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, type ScoringProfile } from '../../src/core/scoring/setup';
import { readBackup } from '../../src/storage/backup';
import { readProfile } from '../../src/storage/readProfile';

const FULL: ScoringProfile = {
  ...DEFAULT_PROFILE,
  id: 'p1',
  name: 'Fighters',
  rooms: ['Attic'],
  skipsKittens: true,
  detailed: {
    ...DEFAULT_PROFILE.detailed,
    basis: 'now',
    ratings: { 'ability:Purr': 'top' },
    rules: [
      {
        id: 'r1', name: 'Strong', points: 3, isOn: false, match: 'any',
        conditions: [
          { kind: 'number', field: 'STR', compare: '≥', value: 7 },
          { kind: 'choice', field: 'sex', is: false, value: 'male' },
          { kind: 'traits', has: 'none', keys: ['passive:HardHead'] },
        ],
      },
    ],
  },
  simple: { ...DEFAULT_PROFILE.simple, traits: { 'mutation:legs:401': -5 } },
};

describe('scoring profiles', () => {
  it('come back the same from a file', () => {
    expect(readProfile(JSON.parse(JSON.stringify(FULL)))).toEqual(FULL);
  });

  it('get the usual setting for anything missing or wrong', () => {
    const profile = readProfile({
      id: 'p2',
      detailed: {
        weights: { statTotal: 9, rareSeven: 'lots' },
        ratings: { 'ability:Purr': 'superb', 'ability:Till': 'bad' },
        rules: [{ id: 'r', conditions: [{ kind: 'number', field: 'height', value: 1 }] }],
      },
    });
    const { weights, ratings, rules } = profile.detailed;
    expect(weights).toEqual({ ...DEFAULT_PROFILE.detailed.weights, statTotal: 9 });
    expect(ratings).toEqual({ 'ability:Till': 'bad' });
    expect(rules).toEqual([{ id: 'r', name: '', points: 0, isOn: true, match: 'all', conditions: [] }]);
    expect(profile.simple).toEqual(DEFAULT_PROFILE.simple);
  });

  it('are part of a backup', () => {
    const file = JSON.stringify({ app: 'mewgenics-breeding-manager', profiles: [FULL] });
    expect(readBackup(file).profiles).toEqual([FULL]);
  });
});
