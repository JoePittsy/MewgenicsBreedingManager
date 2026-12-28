import type { ByteReader } from '../binary/byteReader';
import type { Gender, Sexuality } from '../model/cat';

/** Byte offsets from the end of the cat's name block. */
const LIBIDO = 32;
const SEXUALITY = 40;
const LOVER = 48;
const LOVER_AFFINITY = 56;
const AGGRESSION = 64;
const HATER = 72;
const FERTILITY = 88;

const GENDERS: readonly Gender[] = ['male', 'female'];
const BI_FROM = 0.1;
const GAY_FROM = 0.9;
const NOBODY = 0xffff_ffff;

export interface Personality {
  gender: Gender;
  sexuality: Sexuality;
  sameSexAttraction: number;
  fertility: number;
  libido: number | null;
  aggression: number | null;
  loverKey: number | null;
  loverAffinity: number;
  haterKey: number | null;
}

function readFraction(reader: ByteReader, offset: number): number | null {
  const value = reader.view.getFloat64(offset, true);
  return value >= 0 && value <= 1 ? value : null;
}

function readCatKey(reader: ByteReader, offset: number, ownKey: number): number | null {
  const key = reader.view.getUint32(offset, true);
  return key === 0 || key === NOBODY || key === ownKey ? null : key;
}

/** The save stores attraction to the same sex from 0 to 1. The cut-offs are estimates from real saves. */
function toSexuality(sameSexAttraction: number): Sexuality {
  if (sameSexAttraction < BI_FROM) return 'straight';
  return sameSexAttraction >= GAY_FROM ? 'gay' : 'bi';
}

/** Reads the fixed-position fields that follow the name block at `anchor`. */
export function readPersonality(reader: ByteReader, anchor: number, ownKey: number): Personality {
  const sameSexAttraction = readFraction(reader, anchor + SEXUALITY) ?? 0;
  return {
    gender: GENDERS[reader.bytes[anchor] as number] ?? 'unknown',
    sexuality: toSexuality(sameSexAttraction),
    sameSexAttraction,
    fertility: reader.view.getFloat64(anchor + FERTILITY, true),
    libido: readFraction(reader, anchor + LIBIDO),
    aggression: readFraction(reader, anchor + AGGRESSION),
    loverKey: readCatKey(reader, anchor + LOVER, ownKey),
    loverAffinity: readFraction(reader, anchor + LOVER_AFFINITY) ?? 0,
    haterKey: readCatKey(reader, anchor + HATER, ownKey),
  };
}
