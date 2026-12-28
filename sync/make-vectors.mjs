// Writes `test-vectors.json` with the browser's own encryption, which the mod's tests then have to agree with.
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const { subtle } = crypto;
const hex = (bytes) => Buffer.from(bytes).toString('hex');
const text = (string) => new TextEncoder().encode(string);
const curve = { name: 'ECDH', namedCurve: 'P-256' };

async function seal(key, kind, contents) {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']);
  const locked = await subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: Uint8Array.of(kind) }, cipher, contents);
  return hex(Buffer.concat([Uint8Array.of(kind), nonce, new Uint8Array(locked)]));
}

const [pc, device] = await Promise.all([1, 2].map(() => subtle.generateKey(curve, true, ['deriveBits'])));
const [pcPublic, devicePublic] = await Promise.all([pc, device].map(({ publicKey }) => subtle.exportKey('raw', publicKey)));
const [pcJwk, deviceJwk] = await Promise.all([pc, device].map(({ privateKey }) => subtle.exportKey('jwk', privateKey)));
const pin = '048213';

const shared = await subtle.deriveBits({ name: 'ECDH', public: device.publicKey }, pc.privateKey, 256);
const info = Buffer.concat([text('mewgenics-sync pairing 1'), new Uint8Array(devicePublic), new Uint8Array(pcPublic)]);
const base = await subtle.importKey('raw', shared, 'HKDF', false, ['deriveBits']);
const key = await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: text(pin), info }, base, 256);

const room = crypto.getRandomValues(new Uint8Array(48));
const save = { name: 'steamcampaign01.sav', savedAt: 1_798_000_000_123, file: 'Not really a save' };
const details = Buffer.alloc(10);
details.writeBigUInt64LE(BigInt(save.savedAt));
details.writeUInt16LE(save.name.length, 8);
const packed = Buffer.concat([details, text(save.name), gzipSync(save.file)]);

const vectors = {
  pin,
  pcSecret: hex(Buffer.from(pcJwk.d, 'base64url')),
  pcPublic: hex(pcPublic),
  deviceJwk,
  devicePublic: hex(devicePublic),
  key: hex(key),
  room: hex(room),
  sealedRoom: await seal(key, 0, room),
  save,
  sealedSave: await seal(room.slice(16), 2, packed),
};
writeFileSync(new URL('test-vectors.json', import.meta.url), `${JSON.stringify(vectors, null, 2)}\n`);
