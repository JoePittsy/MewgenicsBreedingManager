import { describe, expect, it } from 'vitest';
import { readMoveAnswer, sealMoves } from '../../src/live/pairing/moveCats';
import { Kind, open, seal } from '../../src/live/pairing/sealing';

const key = crypto.getRandomValues(new Uint8Array(32));

// `sync/mod/tests/moves.rs` reads and writes the same texts.
describe('moving cats on the PC', () => {
  it('asks for each cat and its room, and says when', async () => {
    const sealed = await sealMoves(key, 'a1', [
      [51, 'Attic'],
      [52, 'Floor1_Large'],
    ]);
    const [head, ...cats] = new TextDecoder().decode(await open(key, Kind.move, sealed)).split('\n');
    const [id, madeAt] = (head as string).split(' ');
    expect(id).toBe('a1');
    expect(Math.abs(Date.now() - Number(madeAt))).toBeLessThan(1000);
    expect(cats).toEqual(['51 Attic', '52 Floor1_Large']);
  });

  it('reads which cats were moved', async () => {
    const answer = (text: string) => seal(key, Kind.moved, new TextEncoder().encode(text));
    expect(await readMoveAnswer(key, await answer('a1 done\n51 moved Attic\n52 gone Floor1_Large'))).toEqual({
      id: 'a1',
      result: 'done',
      moved: [[51, 'Attic']],
    });
    expect(await readMoveAnswer(key, await answer('a2 away'))).toEqual({ id: 'a2', result: 'away', moved: [] });
  });
});
