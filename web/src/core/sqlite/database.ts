import { type PageFile, walkTable } from './btree';
import { decodeRecord, type SqlValue } from './record';

const MAGIC = 'SQLite format 3\0';

function openPages(bytes: Uint8Array): PageFile {
  const isSqlite = bytes.length >= 100 && [...MAGIC].every((char, i) => bytes[i] === char.charCodeAt(0));
  if (!isSqlite) throw new Error('This is not a Mewgenics save file');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const storedSize = view.getUint16(16);
  const pageSize = storedSize === 1 ? 65_536 : storedSize;
  return { bytes, view, pageSize, usableSize: pageSize - (bytes[20] as number) };
}

/**
 * A minimal read-only SQLite reader.
 * It only supports what saves use: ordinary tables read from start to end.
 */
export class SqliteDatabase {
  readonly #file: PageFile;
  readonly #rootPages = new Map<string, number>();

  constructor(bytes: Uint8Array) {
    this.#file = openPages(bytes);
    walkTable(this.#file, 1, (_rowId, payload) => {
      const [type, name, , rootPage] = decodeRecord(payload);
      if (type === 'table') this.#rootPages.set(String(name), Number(rootPage));
    });
  }

  /** Calls `visit` for each row. An `INTEGER PRIMARY KEY` column arrives as the row id. */
  forEachRow(table: string, visit: (rowId: number, values: SqlValue[]) => void): void {
    const rootPage = this.#rootPages.get(table);
    if (rootPage === undefined) return;
    walkTable(this.#file, rootPage, (rowId, payload) => visit(rowId, decodeRecord(payload)));
  }

  /** Reads a two-column key/value table into a map. */
  readMap(table: string): Map<string, SqlValue> {
    const map = new Map<string, SqlValue>();
    this.forEachRow(table, (_rowId, [key, value]) => map.set(String(key), value ?? null));
    return map;
  }
}

/** True when the file is a SQLite database whose size matches its own page count. */
export function isCompleteDatabase(bytes: Uint8Array): boolean {
  try {
    const { view, pageSize } = openPages(bytes);
    return view.getUint32(28) * pageSize === bytes.length;
  } catch {
    return false;
  }
}
