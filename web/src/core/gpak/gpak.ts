import { ByteReader } from '../binary/byteReader';

/** One file inside the game's `resources.gpak`. */
export interface GpakEntry {
  /** Such as `data/classes/classes.gon`. */
  name: string;
  offset: number;
  size: number;
}

const FIRST_READ = 1_048_576;
/** The list of files is a few megabytes at most, so needing more than this means it is some other kind of file. */
const LONGEST_LIST = 64 * FIRST_READ;

async function readPart(file: Blob, start: number, size: number): Promise<Uint8Array> {
  return new Uint8Array(await file.slice(start, start + size).arrayBuffer());
}

/** Reads the list of files, or returns null if `bytes` ends before the list does. */
function parseEntries(bytes: Uint8Array): GpakEntry[] | null {
  const reader = new ByteReader(bytes);
  const canRead = (count: number) => reader.position + count <= reader.length;
  if (!canRead(4)) return null;
  const entries: GpakEntry[] = [];
  for (let left = reader.u32(); left > 0; left--) {
    if (!canRead(2)) return null;
    const nameSize = reader.u16();
    if (!canRead(nameSize + 4)) return null;
    entries.push({ name: reader.text(nameSize).replaceAll('\\', '/'), size: reader.u32(), offset: 0 });
  }
  // The files follow the list, one after another in the same order.
  let offset = reader.position;
  for (const entry of entries) {
    entry.offset = offset;
    offset += entry.size;
  }
  return entries;
}

/** Lists what is in the archive. It is several gigabytes, so only the list at the start is read. */
export async function listEntries(file: Blob): Promise<GpakEntry[]> {
  for (let size = FIRST_READ; size <= LONGEST_LIST; size *= 4) {
    const entries = parseEntries(await readPart(file, 0, size));
    const last = entries?.at(-1);
    if (last && last.offset + last.size <= file.size) return entries as GpakEntry[];
    if (entries || size >= file.size) break;
  }
  throw new Error("That is not the game's resources.gpak file");
}

export function readEntry(file: Blob, { offset, size }: GpakEntry): Promise<Uint8Array> {
  return readPart(file, offset, size);
}
