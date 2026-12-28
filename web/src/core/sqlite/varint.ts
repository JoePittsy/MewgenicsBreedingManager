/** A position in a buffer that the varint reader moves forward. */
export interface Cursor {
  at: number;
}

/** Reads SQLite's big-endian variable-length integer (1 to 9 bytes). */
export function readVarint(bytes: Uint8Array, cursor: Cursor): number {
  let value = 0;
  for (let i = 0; i < 8; i++) {
    const byte = bytes[cursor.at++] as number;
    value = value * 128 + (byte & 127);
    if (byte < 128) return value;
  }
  return value * 256 + (bytes[cursor.at++] as number);
}
