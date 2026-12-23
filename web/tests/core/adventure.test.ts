import { describe, expect, it } from 'vitest';
import { ByteReader } from '../../src/core/binary/byteReader';
import { readCondition } from '../../src/core/cat/condition';
import { decodePartyMember } from '../../src/core/cat/decodeCat';
import { readItems } from '../../src/core/cat/items';
import { readRecord } from '../../src/core/cat/record';
import { readAdventure, readPartyKeys } from '../../src/core/save/adventure';
import { readClassesFinished } from '../../src/core/save/classProgress';
import { SaveReader } from '../../src/core/save/saveReader';
import { SqliteDatabase } from '../../src/core/sqlite/database';
import type { SqlValue } from '../../src/core/sqlite/record';
import { readSample, SAMPLE_NAMES } from '../golden/samples';
import { BlockWriter } from './makeBlock';

function stateOf(party: number[], team: string, startedWith: number[]): Uint8Array {
  return new BlockWriter().u32(5).keys(party).zeros(68).u32(12).u64(0).keys([]).utf16(team).keys(startedWith).build();
}

function mapOf(area: string): Uint8Array {
  return new BlockWriter().zeros(32).string(`${area}.gon`).string('SecretBoss').build();
}

const PROPERTIES = new Map<string, SqlValue>([
  ['adventure_coins', 7],
  ['adventure_food', 32],
  ['mapflag_CavesUnlocked', 1],
]);

describe('readAdventure', () => {
  const files = new Map<string, SqlValue>([
    ['adventure_state', stateOf([12, 15], 'Les Félins', [12, 13, 15])],
    ['chapter_map', mapOf('sewers')],
    ['inventory_backpack', new BlockWriter().u32(3).item('Lard').item(null).item('Rock', 'con').build()],
  ]);
  const adventure = readAdventure(files, PROPERTIES, []);

  it('reads the party, its name, and who it lost', () => {
    expect(readPartyKeys(files)).toEqual([12, 15]);
    expect(adventure).toMatchObject({ teamName: 'Les Félins', lost: [13] });
  });

  it('reads what the party carries', () => {
    expect(adventure).toMatchObject({ coins: 7, food: 32, furnitureBoxes: 0, backpack: ['Lard', 'Rock'] });
  });

  it('gives away nothing about the map but where the party is', () => {
    expect(adventure?.area).toBe('sewers');
    expect(JSON.stringify(adventure)).not.toContain('Secret');
  });

  it('knows that one way through the first act is still locked', () => {
    expect(adventure?.unlocked).toEqual(['caves']);
    const unlocked = new Map([...PROPERTIES, ['mapflag_BoneyardUnlocked', 1] as const]);
    expect(readAdventure(files, unlocked, [])?.unlocked).toEqual(['caves', 'boneyard']);
  });

  it('is null when nobody is out', () => {
    expect(readAdventure(new Map(), PROPERTIES, [])).toBeNull();
    expect(readAdventure(new Map([['adventure_state', stateOf([], '', [])]]), PROPERTIES, [])).toBeNull();
  });

  it('copes with a party without a name, map or backpack', () => {
    const state = new BlockWriter().u32(5).keys([12]).zeros(68).keys([12]).build();
    expect(readAdventure(new Map([['adventure_state', state]]), new Map(), [])).toMatchObject({
      teamName: '',
      area: '',
      lost: [],
      backpack: [],
    });
  });
});

describe('readClassesFinished', () => {
  const AREAS = ['caves', 'boneyard'];

  it('finds the classes that each area was finished with', () => {
    const table = new BlockWriter().string('class_unlock_mage').u32(1);
    for (const [area, id] of [['caves', 'Mage'], ['boneyard', 'Medic'], ['caves', 'Colorless'], ['caves', 'any']] as const) {
      table.string(area).string(id).u32(-1).u32(0).u64(1).u32(0);
    }
    expect(readClassesFinished(table.build(), AREAS)).toEqual({ caves: ['Mage', ''], boneyard: ['Medic'] });
  });

  it('agrees with what the game has unlocked for it in a real save', () => {
    const files = new SqliteDatabase(readSample('202cats.sav')).readMap('files');
    const finished = readClassesFinished(files.get('npc_progress') as Uint8Array, AREAS);
    expect(finished).toEqual({ caves: ['Fighter', 'Mage', 'Tank', 'Thief'], boneyard: ['Fighter', 'Mage', 'Tank', 'Thief'] });
  });

  it('finds none in a save without a table', () => {
    expect(readClassesFinished(undefined, AREAS)).toEqual({ caves: [], boneyard: [] });
  });
});

describe('how a cat is doing', () => {
  const start = (health: number) => new BlockWriter().string('spd').u32(health).zeros(6);

  it('reads its health and what it takes into the next fight', () => {
    const block = start(5).u32(2).string('Fear 1').u32(0).string('AddStartingMana 5').u32(0).build();
    expect(readCondition(new ByteReader(block))).toEqual({ health: 5, carriedEffects: ['Fear 1', 'AddStartingMana 5'] });
  });

  it('knows when it is unhurt', () => {
    expect(readCondition(new ByteReader(start(0x3fff_ffff).u32(0).build()))).toEqual({ health: null, carriedEffects: [] });
  });

  it('reads the items it wears, past empty slots', () => {
    const block = new BlockWriter().item(null).item('PaperHat').item(null).item(null).item('SmallRune', 'con').build();
    expect(readItems(new ByteReader(block), 5)).toEqual(['PaperHat', 'SmallRune']);
  });

  it('reads its injuries, and the areas it cleared', () => {
    const injuries = new BlockWriter().u32(0).u32(2).zeros(12).u32(1).zeros(40).build();
    const block = new BlockWriter().zeros(200).u32((1 << 2) | (1 << 3)).zeros(7);
    const bytes = Uint8Array.from([...block.build(), ...injuries]);
    expect(readRecord(new ByteReader(bytes))).toEqual({ areasCleared: ['alley', 'sewers'], injuries: [1, 1, 5] });
  });
});

describe.each(SAMPLE_NAMES)('%s', (name) => {
  it('has nobody out, but could read any of its cats if they were', () => {
    const bytes = readSample(name);
    expect(new SaveReader().read(bytes).adventure).toBeNull();
    new SqliteDatabase(bytes).forEachRow('cats', (key, [, data]) => {
      const { level, health, items, injuries } = decodePartyMember(key, data as Uint8Array);
      expect(level).toBeLessThan(30);
      expect(health ?? 1).toBeGreaterThanOrEqual(0);
      expect(health ?? 1).toBeLessThan(400);
      expect(items.length).toBeLessThanOrEqual(5);
      expect(injuries.length).toBeLessThan(40);
    });
  });
});
