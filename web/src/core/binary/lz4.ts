/** Reads the extra bytes LZ4 uses when a length does not fit in its token. */
function extendLength(source: Uint8Array, position: number): { extra: number; next: number } {
  let extra = 0;
  let next = position;
  let byte: number;
  do {
    byte = source[next++] ?? 0;
    extra += byte;
  } while (byte === 255);
  return { extra, next };
}

/**
 * Decompresses one raw LZ4 block into `target` and returns the number of bytes written.
 * The caller owns `target`, so one buffer can be reused for thousands of small blocks.
 */
export function decompressLz4Block(source: Uint8Array, target: Uint8Array): number {
  let read = 0;
  let write = 0;
  while (read < source.length) {
    const token = source[read++] as number;

    let literals = token >> 4;
    if (literals === 15) {
      const { extra, next } = extendLength(source, read);
      literals += extra;
      read = next;
    }
    for (const end = read + literals; read < end; ) target[write++] = source[read++] as number;
    if (read >= source.length) break;

    const distance = (source[read] as number) | ((source[read + 1] as number) << 8);
    read += 2;
    if (distance === 0 || distance > write) throw new Error('Corrupt LZ4 block');

    let matched = token & 15;
    if (matched === 15) {
      const { extra, next } = extendLength(source, read);
      matched += extra;
      read = next;
    }
    // Copied byte by byte because a match may overlap the bytes it is producing.
    for (const end = write + matched + 4; write < end; write++) target[write] = target[write - distance] as number;
  }
  return write;
}
