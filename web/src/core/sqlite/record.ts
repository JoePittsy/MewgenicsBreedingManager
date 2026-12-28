import { type Cursor, readVarint } from './varint';

export type SqlValue = null | number | string | Uint8Array;

const TEXT = new TextDecoder('utf-8');
const INTEGER_BYTES = [0, 1, 2, 3, 4, 6, 8];

function readInteger(payload: Uint8Array, start: number, byteCount: number): number {
  let value = (payload[start] as number) << 24 >> 24; // The first byte carries the sign.
  for (let i = 1; i < byteCount; i++) value = value * 256 + (payload[start + i] as number);
  return value;
}

function readValue(payload: Uint8Array, type: number, cursor: Cursor): SqlValue {
  const start = cursor.at;
  if (type === 0) return null;
  if (type <= 6) {
    const byteCount = INTEGER_BYTES[type] as number;
    cursor.at += byteCount;
    return readInteger(payload, start, byteCount);
  }
  if (type === 7) {
    cursor.at += 8;
    return new DataView(payload.buffer, payload.byteOffset + start, 8).getFloat64(0);
  }
  if (type <= 9) return type - 8;
  cursor.at += (type - 12) >> 1;
  const content = payload.subarray(start, cursor.at);
  return type % 2 === 0 ? content : TEXT.decode(content);
}

/** Decodes one SQLite record. Blobs are views into the payload, not copies. */
export function decodeRecord(payload: Uint8Array): SqlValue[] {
  const header: Cursor = { at: 0 };
  const headerSize = readVarint(payload, header);
  const body: Cursor = { at: headerSize };
  const values: SqlValue[] = [];
  while (header.at < headerSize) values.push(readValue(payload, readVarint(payload, header), body));
  return values;
}
