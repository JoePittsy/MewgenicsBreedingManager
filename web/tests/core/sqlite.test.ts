import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { isCompleteDatabase, SqliteDatabase } from '../../src/core/sqlite/database';
import type { SqlValue } from '../../src/core/sqlite/record';

const folder = mkdtempSync(join(tmpdir(), 'sqlite-'));
afterAll(() => rmSync(folder, { recursive: true }));

/** Awkward values: every integer width, overflow pages of several sizes, and empty content. */
const VALUES: SqlValue[] = [
  null, 0, 1, -1, 127, -128, 32_767, -32_768, 8_388_607, -8_388_608, 2_147_483_647, -2_147_483_648,
  140_737_488_355_327, -140_737_488_355_328, Number.MAX_SAFE_INTEGER, 1.5, -0.25,
  '', 'Ünïcödé 猫', 'x'.repeat(50_000), new Uint8Array(0), new Uint8Array(4_061).fill(7), new Uint8Array(4_062).fill(8),
  new Uint8Array(20_000).fill(9),
];
const ROWS = Array.from({ length: 3_000 }, (_, i) => ({ key: i * 3 + 1, value: VALUES[i % VALUES.length] ?? null }));

describe.each([512, 4_096, 65_536])('SqliteDatabase with %i-byte pages', (pageSize) => {
  let bytes: Uint8Array;
  beforeAll(() => {
    const path = join(folder, `${pageSize}.db`);
    const database = new DatabaseSync(path);
    database.exec(`PRAGMA page_size = ${pageSize}; CREATE TABLE items (key INTEGER PRIMARY KEY, value); BEGIN`);
    const insert = database.prepare('INSERT INTO items VALUES (?, ?)');
    for (const { key, value } of ROWS) insert.run(key, value);
    database.exec('COMMIT');
    database.close();
    bytes = new Uint8Array(readFileSync(path));
  });

  it('reads back every row that real SQLite wrote', () => {
    const rows: { key: number; value: SqlValue }[] = [];
    new SqliteDatabase(bytes).forEachRow('items', (key, [, value = null]) => rows.push({ key, value }));
    expect(rows.length).toBe(ROWS.length);
    expect(rows.every((row, i) => row.key === ROWS[i]?.key && isSame(row.value, ROWS[i].value))).toBe(true);
  });

  it('recognises a file that is only partly written', () => {
    expect(isCompleteDatabase(bytes)).toBe(true);
    expect(isCompleteDatabase(bytes.subarray(0, bytes.length - pageSize))).toBe(false);
    expect(isCompleteDatabase(new Uint8Array(0))).toBe(false);
  });
});

function isSame(a: SqlValue, b: SqlValue): boolean {
  if (a instanceof Uint8Array && b instanceof Uint8Array) return Buffer.compare(a, b) === 0;
  return a === b;
}
