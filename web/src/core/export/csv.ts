import type { CellValue, Sheet } from './sheet';

/** Tells Excel that the text is UTF-8. Without it, accents in cat names turn into gibberish. */
const BYTE_ORDER_MARK = '\uFEFF';
/** A spreadsheet would run text that starts like this as a formula, and anyone can name a cat `=1+1`. */
const LOOKS_LIKE_FORMULA = /^[=+\-@\t\r]/;

function writeCell(value: CellValue): string {
  if (typeof value === 'number') return String(value);
  const text = LOOKS_LIKE_FORMULA.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function writeCsv({ headings, rows }: Sheet): string {
  return BYTE_ORDER_MARK + [headings, ...rows].map((row) => `${row.map(writeCell).join(',')}\r\n`).join('');
}
