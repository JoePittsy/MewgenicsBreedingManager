import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { writeCsv } from '../../src/core/export/csv';
import type { Sheet } from '../../src/core/export/sheet';
import { writeXlsx } from '../../src/core/export/xlsx';

const sheet: Sheet = {
  headings: ['Name', 'STR'],
  rows: [
    ['Zoë, "the cat"', 7],
    ['=1+1', -2],
    ['Tom & <Jerry>', ''],
  ],
};

describe('writeCsv', () => {
  it('quotes what needs it, and defuses formulas', () => {
    expect(writeCsv(sheet)).toBe('\uFEFFName,STR\r\n"Zoë, ""the cat""",7\r\n\'=1+1,-2\r\nTom & <Jerry>,\r\n');
  });
});

describe('writeXlsx', () => {
  const files = unzipSync(writeXlsx(sheet));
  const xml = strFromU8(files['xl/worksheets/sheet1.xml'] ?? new Uint8Array());

  it('keeps numbers as numbers and text as text', () => {
    expect(xml).toContain('<v>7</v>');
    expect(xml).toContain('>=1+1</t>');
    expect(xml).toContain('Tom &amp; &lt;Jerry&gt;');
  });

  it('covers every row and column with the filter', () => {
    expect(xml).toContain('<autoFilter ref="A1:B4"/>');
    const wide = { headings: Array.from({ length: 30 }, (_, i) => `H${i}`), rows: [] };
    expect(strFromU8(unzipSync(writeXlsx(wide))['xl/worksheets/sheet1.xml'] ?? new Uint8Array())).toContain('A1:AD1');
  });

  it('drops characters that would make the file unreadable', () => {
    const odd = writeXlsx({ headings: ['Name'], rows: [['a\u0001b']] });
    expect(strFromU8(unzipSync(odd)['xl/worksheets/sheet1.xml'] ?? new Uint8Array())).toContain('>ab</t>');
  });
});
