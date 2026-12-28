import { expect, it } from 'vitest';
import { describeAbilities, findPicture } from '../../scripts/wiki/readAbilities';

const FILES = new Set(['ABILITY_Grab.svg', "ABILITY_Cupid's_Arrow.svg", 'ABILITY_Placeholder_(Active).svg']);

it('finds the picture under any of the names that the wiki gives it', () => {
  const find = (image: string, name: string) => findPicture({ image, name }, FILES);
  expect(find('ABILITY Grab.svg', 'Bear Hug')).toBe('ABILITY_Grab.svg');
  expect(find('ABILITY Grab (Ability).svg', 'Bear Hug')).toBe('ABILITY_Grab.svg');
  expect(find('ABILITY Arrow.svg', 'Cupid&#39;s Arrow')).toBe("ABILITY_Cupid's_Arrow.svg");
  expect(find('ABILITY Placeholder (Active).svg', 'Nothing')).toBeUndefined();
});

it('goes by the id used in the game, of which a row can have several', () => {
  const rows = [
    { id: 'BearHug, BearHugToo', name: 'Grab', className: 'Tank', mana: '3', upgradedMana: '3' },
    { id: 'DumbMove', name: '1D Chess', className: 'Fighter', mana: '3', upgradedMana: '1' },
    { id: 'NotInTheGame', name: 'Grab' },
  ];
  const grab = { className: 'Tank', mana: '3', picture: 'ABILITY_Grab.svg' };
  expect(describeAbilities(new Set(['BearHug', 'BearHugToo', 'DumbMove']), rows, FILES)).toEqual({
    BearHug: grab,
    BearHugToo: grab,
    DumbMove: { className: 'Fighter', mana: '3', upgradedMana: '1' },
  });
});
