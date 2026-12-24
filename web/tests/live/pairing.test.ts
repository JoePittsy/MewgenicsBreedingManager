import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readReceivedSave } from '../../src/live/pairing/receivedSave';
import { agree, type Bytes, Kind, open, publicBytes, seal } from '../../src/live/pairing/sealing';

// The mod has to agree with the same file, so the two can always understand each other.
const vectors = JSON.parse(readFileSync('../sync/test-vectors.json', 'utf8')) as {
  pin: string;
  deviceJwk: JsonWebKey;
  save: { name: string; savedAt: number; file: string };
} & Record<'pcPublic' | 'devicePublic' | 'key' | 'room' | 'sealedRoom' | 'sealedSave', string>;

const bytes = (hex: string): Bytes => Uint8Array.from(Buffer.from(hex, 'hex'));

async function deviceKeys(): Promise<CryptoKeyPair> {
  const curve = { name: 'ECDH', namedCurve: 'P-256' };
  const { d: _, ...publicPart } = vectors.deviceJwk;
  return {
    privateKey: await crypto.subtle.importKey('jwk', vectors.deviceJwk, curve, true, ['deriveBits']),
    publicKey: await crypto.subtle.importKey('jwk', { ...publicPart, key_ops: [] }, curve, true, []),
  };
}

describe('pairing messages', () => {
  it('agrees on the same key as the mod, but only with the same PIN', async () => {
    const ours = await deviceKeys();
    expect(await publicBytes(ours)).toEqual(bytes(vectors.devicePublic));
    expect(await agree(ours, bytes(vectors.pcPublic), vectors.pin)).toEqual(bytes(vectors.key));
    expect(await agree(ours, bytes(vectors.pcPublic), '000000')).not.toEqual(bytes(vectors.key));
  });

  it('opens the room and the save that the mod locked', async () => {
    const room = await open(bytes(vectors.key), Kind.room, bytes(vectors.sealedRoom));
    expect(room).toEqual(bytes(vectors.room));
    const save = await readReceivedSave(room.slice(16), bytes(vectors.sealedSave));
    expect([save.fileName, save.savedAt]).toEqual([vectors.save.name, vectors.save.savedAt]);
    expect(new TextDecoder().decode(save.bytes)).toBe(vectors.save.file);
  });

  it('refuses a message that was changed, or that is of another kind', async () => {
    const key = crypto.getRandomValues(new Uint8Array(32));
    const sealed = await seal(key, Kind.save, bytes('c0ffee'));
    expect(await open(key, Kind.save, sealed)).toEqual(bytes('c0ffee'));
    await expect(open(key, Kind.room, sealed)).rejects.toThrow();
    await expect(open(key, Kind.room, Uint8Array.from(sealed, (byte, at) => (at ? byte : Kind.room)))).rejects.toThrow();
    await expect(open(key, Kind.save, sealed.with(20, (sealed[20] as number) ^ 1) as Bytes)).rejects.toThrow();
  });
});
