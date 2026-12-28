import { type Cursor, readVarint } from './varint';

const LEAF_PAGE = 13;
const INTERIOR_PAGE = 5;
const FILE_HEADER_BYTES = 100;

/** The raw pages of a SQLite file. */
export interface PageFile {
  bytes: Uint8Array;
  view: DataView;
  pageSize: number;
  /** Page size minus the bytes SQLite reserves at the end of each page. */
  usableSize: number;
}

export type RowVisitor = (rowId: number, payload: Uint8Array) => void;

/** How many bytes of a row stay in its leaf page before the rest moves to overflow pages. */
function localPayloadSize(payloadSize: number, usableSize: number): number {
  const maxLocal = usableSize - 35;
  if (payloadSize <= maxLocal) return payloadSize;
  const minLocal = Math.floor(((usableSize - 12) * 32) / 255) - 23;
  const surplus = minLocal + ((payloadSize - minLocal) % (usableSize - 4));
  return surplus <= maxLocal ? surplus : minLocal;
}

function collectOverflow(file: PageFile, start: number, payloadSize: number, localSize: number): Uint8Array {
  const payload = new Uint8Array(payloadSize);
  payload.set(file.bytes.subarray(start, start + localSize));
  let written = localSize;
  let page = file.view.getUint32(start + localSize);
  while (written < payloadSize && page !== 0) {
    const pageStart = (page - 1) * file.pageSize;
    const size = Math.min(payloadSize - written, file.usableSize - 4);
    payload.set(file.bytes.subarray(pageStart + 4, pageStart + 4 + size), written);
    written += size;
    page = file.view.getUint32(pageStart);
  }
  if (written < payloadSize) throw new Error('Save file is incomplete');
  return payload;
}

function visitLeafCell(file: PageFile, cellStart: number, visit: RowVisitor): void {
  const cursor: Cursor = { at: cellStart };
  const payloadSize = readVarint(file.bytes, cursor);
  const rowId = readVarint(file.bytes, cursor);
  const localSize = localPayloadSize(payloadSize, file.usableSize);
  const payload = localSize === payloadSize
    ? file.bytes.subarray(cursor.at, cursor.at + payloadSize)
    : collectOverflow(file, cursor.at, payloadSize, localSize);
  visit(rowId, payload);
}

/** Visits every row of the table whose tree starts at `page`, in key order. */
export function walkTable(file: PageFile, page: number, visit: RowVisitor): void {
  const pageStart = (page - 1) * file.pageSize;
  const header = page === 1 ? FILE_HEADER_BYTES : pageStart;
  const type = file.bytes[header];
  if (type !== LEAF_PAGE && type !== INTERIOR_PAGE) throw new Error('Save file is damaged');

  const isLeaf = type === LEAF_PAGE;
  const cellCount = file.view.getUint16(header + 3);
  const pointers = header + (isLeaf ? 8 : 12);
  for (let i = 0; i < cellCount; i++) {
    const cellStart = pageStart + file.view.getUint16(pointers + i * 2);
    if (isLeaf) visitLeafCell(file, cellStart, visit);
    else walkTable(file, file.view.getUint32(cellStart), visit);
  }
  if (!isLeaf) walkTable(file, file.view.getUint32(header + 8), visit);
}
