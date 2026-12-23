import { describe, expect, it } from 'vitest';
import { plainText } from '../../scripts/wikiItems/plainText';
import { describeRow, findPicture, matchRows } from '../../scripts/wikiItems/readItems';

const SPEED =
  '<span style="position: relative;"><span style="z-index: 0;">+4&nbsp;[[File:Stat Speed.svg|26px|link=Speed|Speed|alt=]]</span>' +
  '<span style="position: absolute; color: transparent; user-select: none;">Speed</span><span style="z-index: 0;"></span></span>';

describe('plainText', () => {
  it('puts the names of icons in their place, once', () => {
    expect(plainText(`${SPEED}<br>`)).toBe('+4 SPD');
    expect(plainText('+4 <span>[[File:UI_Shield_Icon.svg|link=]]</span><br>+1 [[File:UI_Holy Shield_Icon.svg]]')).toBe(
      '+4 Shield\n+1 Holy Shield',
    );
  });

  it('keeps the words of links, and no tags', () => {
    expect(plainText('Gain [[Damage Up (Status)|Damage Up]] and <b>[[Thorns]]</b>.')).toBe('Gain Damage Up and Thorns.');
  });
});

describe('matchRows', () => {
  const items = {
    Conductor: { name: 'Conductor', effect: '' },
    Flask_Half: { name: 'Flask', effect: '' },
    LearnPassive: { name: 'Syringe', effect: '' },
    MadeUp: { name: 'Made Up', effect: '' },
  };
  const rows = [
    { id: 'Conductor', name: 'Conductor', page: 'Conductor (Item)', text: 'Stun.' },
    { id: 'Flask_Full', name: 'Flask', text: 'Full.' },
    { id: 'LearnAbility, LearnPassive', name: 'Ability Syringe', text: 'Teach.' },
  ];

  it('goes by the id, and otherwise takes all but the text from one with the same name', () => {
    const texts = [...matchRows(items, rows)].map(([id, { text }]) => [id, text]);
    expect(texts).toEqual([['Conductor', 'Stun.'], ['Flask_Half', ''], ['LearnPassive', 'Teach.']]);
  });
});

describe('an item', () => {
  it('gets the picture named after its page, or else after itself', () => {
    const row = { page: 'Lice (Item)', name: 'Lice' };
    expect(findPicture(row, new Set(['ITEM_Lice.svg', 'ITEM_Lice_(Item).svg']))).toBe('ITEM_Lice_(Item).svg');
    expect(findPicture(row, new Set(['ITEM_Lice.svg']))).toBe('ITEM_Lice.svg');
    expect(findPicture(row, new Set())).toBeUndefined();
  });

  it('is described in short, also with gaps', () => {
    expect(describeRow({ text: 'Stun.', rarity: 'Very Rare', slot: 'Trinket' })).toEqual({ rarity: 'very rare', slot: 'Trinket', text: 'Stun.' });
    expect(describeRow({ text: null, rarity: 'No Rarity', slot: null })).toEqual({ rarity: undefined, slot: '', text: '' });
  });

  it('shows a curse instead of its rarity, as the game does', () => {
    const rarityOf = (rarity: string, cursed = '') => describeRow({ rarity, cursed }).rarity;
    expect([rarityOf('Rare'), rarityOf('Rare', '1'), rarityOf('Common')]).toEqual(['rare', 'cursed', undefined]);
  });
});
