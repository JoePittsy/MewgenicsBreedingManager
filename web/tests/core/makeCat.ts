import type { Cat, Mutation } from '../../src/core/model/cat';

/** A cat with nothing remarkable about it, for tests to change as they need. */
const ORDINARY: Cat = {
  key: 1,
  id: '1',
  name: 'Cat',
  gender: 'male',
  sexuality: 'straight',
  sameSexAttraction: 0,
  fertility: 1,
  look: [],
  baseStats: [5, 5, 5, 5, 5, 5, 5],
  totalStats: [5, 5, 5, 5, 5, 5, 5],
  hasAdventured: false,
  birthDays: [0],
  deathDay: null,
  aggression: 0.5,
  libido: 0.5,
  className: '',
  abilities: ['BasicMelee'],
  passives: [],
  passiveTiers: [],
  disorders: [],
  mutations: [],
  defects: [],
  loverKey: null,
  loverAffinity: 0,
  haterKey: null,
  status: 'house',
  room: 'Attic',
  parents: [null, null],
  children: [],
  generation: 0,
  inbreeding: 0,
  isAccessible: true,
};

export function makeCat(changes: Partial<Cat> = {}): Cat {
  return { ...ORDINARY, ...changes };
}

export function makeMutation(changes: Partial<Mutation> = {}): Mutation {
  return { group: '', id: 0, name: '', effect: '', stats: null, slots: [], isDefect: false, ...changes };
}
