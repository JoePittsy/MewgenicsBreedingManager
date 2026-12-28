import { describe, expect, it } from 'vitest';
import { isSignOfLife, readAnswer, sealOrders, sealQuestion } from '../../src/live/pairing/orders';
import { Kind, open, seal } from '../../src/live/pairing/sealing';

const key = crypto.getRandomValues(new Uint8Array(32));

// `sync/mod/tests/orders.rs` reads and writes the same texts.
describe('orders for the PC', () => {
  it('asks for each cat and its room if it has one, and says when', async () => {
    const sealed = await sealOrders(key, 'a1', [
      [51, 'Attic'],
      [52, 'Floor1_Large'],
      [53],
    ]);
    const [head, ...cats] = new TextDecoder().decode(await open(key, Kind.order, sealed)).split('\n');
    const [id, madeAt] = (head as string).split(' ');
    expect(id).toBe('a1');
    expect(Math.abs(Date.now() - Number(madeAt))).toBeLessThan(1000);
    expect(cats).toEqual(['51 Attic', '52 Floor1_Large', '53']);
  });

  it('reads which cats were moved or shown', async () => {
    const answer = (text: string) => seal(key, Kind.answer, new TextEncoder().encode(text));
    expect(await readAnswer(key, await answer('a1 done\n51 moved Attic\n52 gone Floor1_Large'))).toEqual({
      id: 'a1',
      result: 'done',
      moved: [[51, 'Attic']],
      shown: [],
    });
    expect(await readAnswer(key, await answer('a2 away'))).toEqual({ id: 'a2', result: 'away', moved: [], shown: [] });
    expect((await readAnswer(key, await answer('a3 done\n53 shown'))).shown).toEqual([53]);
  });

  it('tells the answer to a mere question from one to orders', async () => {
    const asked = new TextDecoder().decode(await open(key, Kind.order, await sealQuestion(key)));
    const reply = (text: string) => seal(key, Kind.answer, new TextEncoder().encode(text)).then((sealed) => readAnswer(key, sealed));
    expect(isSignOfLife(await reply(asked.replace(/ 0$/, ' late')))).toBe(true);
    expect(isSignOfLife(await reply('a1 late'))).toBe(false);
  });
});
