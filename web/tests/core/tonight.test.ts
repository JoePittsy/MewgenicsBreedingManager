import { describe, expect, it } from 'vitest';
import { whyNotTonight } from '../../src/core/breeding/tonight';
import type { RoomSummary } from '../../src/core/house/roomStats';
import type { Cat } from '../../src/core/model/cat';
import { makeCat } from './makeCat';

const makeRoom = (comfort: number, crowding: number): RoomSummary => {
  return { room: 'Attic', cats: 0, furniture: 0, crowding, stats: { comfort, stimulation: 0, appeal: 0, health: 0, mutation: 0 } };
};

const [a, b] = [makeCat({ name: 'Jello' }), makeCat({ key: 2, name: 'Vaine' })];
const withB = (changes: Partial<Cat>) => whyNotTonight(a, { ...b, ...changes }, [makeRoom(0, 0)]);

describe('whyNotTonight', () => {
  it('has no objection to two cats in a decent room', () => {
    expect(withB({})).toBeNull();
    expect(whyNotTonight(a, b, [makeRoom(-9, 9)])).toBeNull();
  });

  it('says what is wrong with their room', () => {
    expect(whyNotTonight(a, b, [makeRoom(-138, 144)])).toBe('Attic is too crowded');
    expect(whyNotTonight(a, b, [makeRoom(-30, 2)])).toBe('Attic is too uncomfortable');
  });

  it('says which cat is not there, or not ready', () => {
    expect(withB({ room: 'Floor2_Small' })).toBe('Jello is in Attic, Vaine in 2F Left');
    expect(withB({ status: 'adventure', room: '' })).toBe('Vaine is on an adventure');
    expect(withB({ isKitten: true })).toBe('Vaine is still a kitten');
    expect(withB({ room: '' })).toBe('Vaine has no room');
  });
});
