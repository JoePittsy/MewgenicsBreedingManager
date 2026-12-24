import { Close, type Connection, ConnectionClosed, connectTo } from './connection';
import { agree, type Bytes, Kind, makeKeyPair, open, publicBytes, seal } from './sealing';

/** What the PC shares with its devices: where to meet on the relay, and the key to its messages. */
export interface Room {
  id: string;
  key: Bytes;
}

const ID_BYTES = 16;
const PIN = /^\d{6}$/;

function toHex(bytes: Bytes): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function describe(error: unknown): Error {
  const code = error instanceof ConnectionClosed ? error.code : 0;
  if (code === Close.noSuchPin || code === Close.pinRanOut) return new Error('Wrong PIN, or it ran out');
  if (code === Close.tooManyTries) return new Error('Too many tries. Wait a minute.');
  if (code) return new Error("Couldn't connect. Check your connection.");
  return new Error("That didn't work. Get a new PIN.");
}

async function nextBytes(connection: Connection): Promise<Bytes> {
  const message = await connection.next();
  if (typeof message === 'string') throw new Error('Not a pairing message');
  return message;
}

async function shakeHands(connection: Connection, pin: string): Promise<Room> {
  const ours = await makeKeyPair();
  connection.send(await publicBytes(ours));
  const key = await agree(ours, await nextBytes(connection), pin);
  const room = await open(key, Kind.room, await nextBytes(connection));
  connection.send(await seal(key, Kind.accepted, new Uint8Array()));
  return { id: toHex(room.slice(0, ID_BYTES)), key: room.slice(ID_BYTES) };
}

/** Trades the PIN on the PC's screen for its room. Throws an error that can be shown to the player. */
export async function pairWithPc(relay: string, typed: string): Promise<Room> {
  const pin = typed.replace(/\s/g, '');
  if (!PIN.test(pin)) throw new Error('The PIN has 6 digits');
  const connection = await connectTo(`${relay}/pair/${pin}/device`);
  try {
    return await shakeHands(connection, pin);
  } catch (error) {
    throw describe(error);
  } finally {
    connection.close();
  }
}
