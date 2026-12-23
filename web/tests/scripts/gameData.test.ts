import { describe, expect, it } from 'vitest';
import { readAbilities } from '../../scripts/gameData/abilities';
import { readAreas, readInjuries } from '../../scripts/gameData/adventure';
import { readClasses } from '../../scripts/gameData/classes';
import { readFurniture } from '../../scripts/gameData/furniture';
import { readGameText } from '../../scripts/gameData/gameText';
import { parseGon } from '../../scripts/gameData/gon';
import { readItems } from '../../scripts/gameData/items';
import { readMutations } from '../../scripts/gameData/mutations';
import { readRoutes } from '../../scripts/gameData/routes';

const findText = readGameText(
  [
    '\ufeffKEY,en,notes',
    '// Abilities,,',
    'BLOCK_NAME,Block,',
    'BLOCK_DESC,"Gain [img:shield] [b]+2[/b],&nbsp;then say ""hi"".",',
    'BLOCK_DESC_COPY,[BLOCK_DESC],',
    'MOVE_DESC,{he} jump,',
    'BLAST_DESC,Deals {v0} damage.,',
    'LUCKY2_DESC,Even luckier.,',
    'IDOL_NAME,Idol of Chastity,',
    'IDOL_DESC,Cats will not breed.,',
    'CHAIR_NAME,Chair,',
    'CHAIR_DESC,,',
  ].join('\r\n'),
);

describe('parseGon', () => {
  it('skips both kinds of comment, including brackets inside them', () => {
    const { fields } = parseGon('a 1 // } b 2\n/* { [ */ c "two words" d [x, y]');
    expect(Object.fromEntries(fields)).toEqual({ a: '1', c: 'two words', d: ['x', 'y'] });
  });
});

describe('readGameText', () => {
  it('turns formatted text into plain text', () => {
    expect(findText('BLOCK_DESC')).toBe('Gain Shield +2, then say "hi".');
  });

  it('follows entries that point at another one', () => {
    expect(findText('BLOCK_DESC_COPY')).toBe(findText('BLOCK_DESC'));
  });

  it('gives nothing for a missing key', () => {
    expect(findText('NOPE')).toBe('');
  });
});

describe('readAbilities', () => {
  const read = (source: string) => readAbilities([parseGon(source)], findText);

  it('takes text from the ability this one is a variant of', () => {
    const { Block2 } = read('Block { meta { name BLOCK_NAME desc BLAST_DESC } } Block2 { variant_of Block }');
    expect(Block2).toEqual({ name: 'Block', effect: 'Deals X damage.' });
  });

  it('lists the stats a passive gives at each level', () => {
    const { Lucky } = read('Lucky { name BLOCK_NAME 1 { stats { lck 4 } } 2 { desc LUCKY2_DESC stats { lck 7 con -1 } } }');
    expect(Lucky).toEqual({
      name: 'Block',
      effect: '+4 LCK',
      upgraded: '-1 CON, +7 LCK. Even luckier.',
      stats: [0, 0, 0, 0, 0, 0, 4],
      upgradedStats: [0, 0, -1, 0, 0, 0, 7],
    });
  });

  it('leaves out prompts for choosing where to move', () => {
    expect(read('Jump { meta { name BLOCK_NAME desc MOVE_DESC } }').Jump?.effect).toBe('');
  });
});

describe('what abilities are good for', () => {
  const goodFor = (source: string, id: string) =>
    readAbilities([parseGon(source.replaceAll('NAMED', 'meta { name BLOCK_NAME }'))], findText)[id]?.goodFor;

  it('finds Holy abilities, also through the ability that one is a variant of', () => {
    const source = 'Pray { NAMED damage_instance { elements [Holy] } } Pray2 { variant_of Pray }';
    expect([goodFor(source, 'Pray'), goodFor(source, 'Pray2')]).toEqual([['holy'], ['holy']]);
  });

  it('tells abilities that hit several at once from ones that only hit a line', () => {
    const blast = (shape: string) => `Blast { NAMED target { max_aoe 2 ${shape} } damage_instance { damage 3 } }`;
    expect(goodFor(blast(''), 'Blast')).toEqual(['area']);
    expect(goodFor(blast('aoe_mode line'), 'Blast')).toBeUndefined();
  });

  it('finds effects that linger, in abilities and passives', () => {
    expect(goodFor('Bite { NAMED damage_instance { effects { Poison 2 } } }', 'Bite')).toEqual(['lingering']);
    const claws = 'Claws { name BLOCK_NAME 1 { passives { AddStatusToBasicAttack { Bleed 1 } } } }';
    expect(goodFor(claws, 'Claws')).toEqual(['lingering']);
  });
});

it('reads items from files and from the sets they belong to, without numbers that are rolled', () => {
  const file = parseGon(`
    Hat { name BLOCK_NAME desc IDOL_DESC kind head str 2 }
    Paper { bonus 1 Coat { name CHAIR_NAME desc CHAIR_DESC kind neck con aux } }`);
  expect(readItems([file], findText)).toEqual({
    Hat: { name: 'Block', effect: '+2 STR. Cats will not breed.', stats: [2, 0, 0, 0, 0, 0, 0] },
    Coat: { name: 'Chair', effect: '' },
  });
});

it('lists injuries and areas in the order that saves number them', () => {
  const injuries = parseGon('b { id 1 text BLOCK_NAME stats { con -1 } } a { id 0 text CHAIR_NAME } none { id -1 }');
  expect(readInjuries(injuries, findText)).toEqual([
    { name: 'Chair', effect: '' },
    { name: 'Block', effect: '-1 CON' },
  ]);
  const areas = parseGon(`
    chapter_id_enum [debug alley sewers] chapter_names { alley BLOCK_NAME }
    pause_menu_completion_hints { map_areas { alley started sewers mapflag } }`);
  const maps: Record<string, string> = {
    alley: 'act 1 chapter 1 map { exit0 { next_map sewers.gon } exit1 { next_map desert.gon } }',
    sewers: 'act 1 chapter 2',
    desert: 'act 2 chapter 1',
  };
  expect(readAreas(areas, (area) => parseGon(maps[area] ?? ''), findText)).toEqual([
    { id: 'debug', name: 'debug' },
    { id: 'alley', name: 'Block', chapter: 1, next: ['sewers'], flag: 'started' },
    { id: 'sewers', name: 'sewers', chapter: 2, next: [], flag: 'mapflag' },
  ]);
});

it('works out what share of the enemies on each route is of each kind', () => {
  const characters = parseGon(`
    Ghost { properties { health 1 shield 1 flying true } passives { Undead 1 } }
    Slug { properties { health 20 } }
    Snail { properties { health 10 shield 5 } passives { StatusImmunity [Poison Bleed] } }`);
  const maps: Record<string, string> = { sewers: 'a [Slug]', caves: 'b [Snail]', junkyard: 'a [Ghost]', boneyard: 'b [Slug]' };
  const routes = readRoutes((area) => parseGon(`enemy_pools { ${maps[area]} }`), [characters]);
  expect(routes.map(({ id, enemies }) => [id, enemies])).toEqual([
    ['caves', { undead: 0, tiny: 0, lasting: 0.5, grounded: 1 }],
    ['boneyard', { undead: 0.5, tiny: 0.5, lasting: 0.5, grounded: 0.5 }],
  ]);
});

describe('readMutations', () => {
  const read = (source: string) => readMutations(parseGon(`body { ${source} }`), findText);

  it('names mutations from their comments and lists what they change', () => {
    expect(read('300 { // Rock bod* (unused)\n con 1 str -2 shield 3 desc BLAST_DESC\n }')[300]).toEqual({
      name: 'Rock Bod',
      effect: '-2 STR, +1 CON, +3 Shield. Deals X damage.',
      stats: [-2, 0, 1, 0, 0, 0, 0],
      isDefect: false,
    });
  });

  it('stores a missing part under the id used in saves, and not as part 2', () => {
    const mutations = read('2 { con 1 } -2 { //no tail (702)\n tag birth_defect }');
    expect(Object.keys(mutations)).toEqual(['4294967294']);
    expect(mutations[0xffff_fffe]).toMatchObject({ name: 'No Tail', isDefect: true });
  });
});

it('reads class bonuses and the stats each class raises', () => {
  const file = parseGon('Medic { meta { name BLOCK_NAME } stat_mods { con 2 dex -1 } levelup_stats [cha int] } Other { x 1 }');
  expect(readClasses([file], findText)).toEqual([
    { id: 'Medic', name: 'Block', bonuses: [0, -1, 2, 0, 0, 0, 0], growth: [5, 3] },
  ]);
});

describe('readFurniture', () => {
  it('keeps the stats a piece changes, and its description if it has one', () => {
    const file = parseGon(`
      idol { name IDOL_NAME desc IDOL_DESC special true Comfort 5 BreedSuppression 1 }
      chair { name CHAIR_NAME desc CHAIR_DESC set old Appeal 2 Evolution -1 }`);
    expect(readFurniture(file, findText)).toEqual({
      idol: { name: 'Idol of Chastity', effect: 'Cats will not breed.', stats: { comfort: 5 } },
      chair: { name: 'Chair', stats: { appeal: 2, mutation: -1 } },
    });
  });
});
