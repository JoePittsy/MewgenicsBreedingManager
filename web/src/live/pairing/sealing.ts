/** Locks messages so that the relay can't read them. `sync/README.md` describes the format. */

export type Bytes = Uint8Array<ArrayBuffer>;

/** What a message is for. Each kind only ever travels one way. */
export const Kind = { room: 0, accepted: 1, save: 2, order: 3, answer: 4 } as const;
type AnyKind = (typeof Kind)[keyof typeof Kind];

const CURVE = { name: 'ECDH', namedCurve: 'P-256' };
const PURPOSE = 'mewgenics-sync pairing 1';
const NONCE_START = 1;
const NONCE_END = 13;

const { subtle } = crypto;

const importCipher = (key: Bytes, use: KeyUsage) => subtle.importKey('raw', key, 'AES-GCM', false, [use]);
const cipherFor = (kind: AnyKind, iv: Bytes) => ({ name: 'AES-GCM', iv, additionalData: Uint8Array.of(kind) });

export async function seal(key: Bytes, kind: AnyKind, contents: Bytes): Promise<Bytes> {
  const nonce = crypto.getRandomValues(new Uint8Array(NONCE_END - NONCE_START));
  const locked = await subtle.encrypt(cipherFor(kind, nonce), await importCipher(key, 'encrypt'), contents);
  return joined([Uint8Array.of(kind), nonce, new Uint8Array(locked)]);
}

/** Fails if the message is of another kind, was changed on the way, or was locked with another key. */
export async function open(key: Bytes, kind: AnyKind, sealed: Bytes): Promise<Bytes> {
  if (sealed[0] !== kind) throw new Error('Not the expected kind of message');
  const cipher = cipherFor(kind, sealed.slice(NONCE_START, NONCE_END));
  return new Uint8Array(await subtle.decrypt(cipher, await importCipher(key, 'decrypt'), sealed.slice(NONCE_END)));
}

/** Our half of a pairing. It is used once. */
export function makeKeyPair(): Promise<CryptoKeyPair> {
  return subtle.generateKey(CURVE, false, ['deriveBits']);
}

export async function publicBytes(pair: CryptoKeyPair): Promise<Bytes> {
  return new Uint8Array(await subtle.exportKey('raw', pair.publicKey));
}

/** The key that only we and the PC can know. Both also need to have used the same PIN. */
export async function agree(ours: CryptoKeyPair, pc: Bytes, pin: string): Promise<Bytes> {
  const theirs = await subtle.importKey('raw', pc, CURVE, false, []);
  const shared = await subtle.deriveBits({ name: 'ECDH', public: theirs }, ours.privateKey, 256);
  const encoder = new TextEncoder();
  const info = joined([encoder.encode(PURPOSE), await publicBytes(ours), pc]);
  const rule = { name: 'HKDF', hash: 'SHA-256', salt: encoder.encode(pin), info };
  return new Uint8Array(await subtle.deriveBits(rule, await subtle.importKey('raw', shared, 'HKDF', false, ['deriveBits']), 256));
}

function joined(parts: readonly Bytes[]): Bytes {
  const whole = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}
