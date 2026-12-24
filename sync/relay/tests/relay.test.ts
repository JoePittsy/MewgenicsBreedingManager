import { randomBytes, randomInt } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client } from './client';
import { startRelay } from './worker';

let relay: Awaited<ReturnType<typeof startRelay>>;

beforeAll(async () => {
  relay = await startRelay();
}, 30_000);
afterAll(() => relay.stop());

const newPin = () => String(randomInt(1e6)).padStart(6, '0');
const newRoom = () => randomBytes(16).toString('hex');
async function connect(path: string): Promise<Client> {
  const client = new Client(`${relay.address}/${path}`);
  await client.opened;
  return client;
}
const closeCode = async (path: string) => (await connect(path)).closed;
const save = (text: string) => Uint8Array.from([2, ...Buffer.from(text)]);

describe('pairing', () => {
  it('introduces the PC and the device with the right PIN, then ends', async () => {
    const pin = newPin();
    const pc = await connect(`pair/${pin}/pc`);
    expect(await pc.next()).toBe('ready');
    const device = await connect(`pair/${pin}/device`);
    device.send(Uint8Array.of(7, 8));
    expect(await pc.next()).toEqual(Uint8Array.of(7, 8));
    pc.send(Uint8Array.of(9));
    expect(await device.next()).toEqual(Uint8Array.of(9));
    device.leave();
    expect(await pc.closed).toBe(4404);
    expect(await closeCode(`pair/${pin}/device`)).toBe(4404);
  });

  it('turns away a wrong PIN, a second device and a second PC', async () => {
    const pin = newPin();
    expect(await closeCode(`pair/${pin}/device`)).toBe(4404);
    const pc = await connect(`pair/${pin}/pc`);
    await pc.next();
    expect(await closeCode(`pair/${pin}/pc`)).toBe(4409);
    const device = await connect(`pair/${pin}/device`);
    device.send(Uint8Array.of(1));
    await pc.next();
    expect(await closeCode(`pair/${pin}/device`)).toBe(4404);
    pc.leave();
    expect(await device.closed).toBe(4404);
  });
});

describe('a room', () => {
  it('sends saves to every device, and the newest one to a device that comes later', async () => {
    const room = newRoom();
    const first = await connect(`room/${room}/device`);
    expect(await first.next()).toBe('offline');
    const pc = await connect(`room/${room}/pc`);
    expect(await first.next()).toBe('online');
    pc.send(save('monday'));
    pc.send(save('tuesday'));
    expect(await first.next()).toEqual(save('monday'));
    expect(await first.next()).toEqual(save('tuesday'));
    pc.leave();
    expect(await first.next()).toBe('offline');

    const later = await connect(`room/${room}/device`);
    expect(await later.next()).toBe('offline');
    expect(await later.next()).toEqual(save('tuesday'));
  });

  it('passes other messages on without keeping them, and only to the other side', async () => {
    const room = newRoom();
    const pc = await connect(`room/${room}/pc`);
    pc.send('ping');
    expect(await pc.next()).toBe('pong');
    const [one, two] = [await connect(`room/${room}/device`), await connect(`room/${room}/device`)];
    expect([await one.next(), await two.next()]).toEqual(['online', 'online']);
    one.send(Uint8Array.of(4, 1));
    expect(await pc.next()).toEqual(Uint8Array.of(4, 1));
    pc.send(Uint8Array.of(3, 1));
    expect(await two.next()).toEqual(Uint8Array.of(3, 1));
    const later = await connect(`room/${room}/device`);
    expect(await later.next()).toBe('online');
    expect(await later.rest()).toEqual([]);
  });

  it('lets a PC take over from its own dropped connection', async () => {
    const room = newRoom();
    const old = await connect(`room/${room}/pc`);
    const device = await connect(`room/${room}/device`);
    expect(await device.next()).toBe('online');
    const pc = await connect(`room/${room}/pc`);
    pc.send(save('new'));
    expect(await device.next()).toBe('online');
    expect(await device.next()).toEqual(save('new'));
    device.send(Uint8Array.of(4));
    expect(await pc.next()).toEqual(Uint8Array.of(4));
    expect([await old.rest(), await device.rest()]).toEqual([[], []]);
  });

  it('forgets everything when the PC says so, and ignores a device that tries', async () => {
    const room = newRoom();
    const pc = await connect(`room/${room}/pc`);
    pc.send(save('secret'));
    const device = await connect(`room/${room}/device`);
    device.send('forget');
    expect([await device.next(), await device.next()]).toEqual(['online', save('secret')]);
    pc.send('forget');
    expect(await device.next()).toBe('unpaired');
    pc.leave();
    const later = await connect(`room/${room}/device`);
    expect(await later.next()).toBe('unpaired');
    expect(await later.rest()).toEqual([]);
  });

  it('takes a save of a huge house, and refuses one that it could not keep', async () => {
    const pc = await connect(`room/${newRoom()}/pc`);
    pc.send(new Uint8Array(2_000_000).fill(2));
    pc.send('ping');
    expect(await pc.next()).toBe('pong');
    pc.send(new Uint8Array(2_000_001).fill(2));
    expect(await pc.closed).toBe(4413);
  });
});

it('slows down anyone who is guessing PINs', { timeout: 30_000 }, async () => {
  const guess = () => closeCode(`pair/${newPin()}/device`);
  const codes: number[] = [];
  // Cloudflare's count can be a few seconds behind.
  while (!codes.includes(4429) && codes.length < 100) {
    codes.push(...(await Promise.all(Array.from({ length: 10 }, guess))));
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  console.log(`Refused after ${codes.indexOf(4429)} guesses`);
  expect(codes).toContain(4429);
});

it('answers other addresses with a plain page', async () => {
  const home = relay.address.replace('ws', 'http');
  expect((await fetch(home)).status).toBe(200);
  expect((await fetch(`${home}/pair/12345/pc`)).status).toBe(404);
  expect((await fetch(`${home}/pair/123456/pc`)).status).toBe(426);
});
