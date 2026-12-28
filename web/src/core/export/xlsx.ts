import { strToU8, zipSync } from 'fflate';
import type { CellValue, Sheet } from './sheet';

const HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const SPREADSHEET = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const DOCUMENT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const OFFICE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

/** The parts of the file that are the same for every sheet. Style 1 is for headings. */
const FIXED_FILES: Record<string, string> = {
  '[Content_Types].xml':
    `<Types xmlns="${PACKAGE}/content-types">` +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    `<Override PartName="/xl/workbook.xml" ContentType="${OFFICE}.sheet.main+xml"/>` +
    `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="${OFFICE}.worksheet+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="${OFFICE}.styles+xml"/></Types>`,
  '_rels/.rels':
    `<Relationships xmlns="${PACKAGE}/relationships">` +
    `<Relationship Id="rId1" Type="${DOCUMENT}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  'xl/workbook.xml':
    `<workbook xmlns="${SPREADSHEET}" xmlns:r="${DOCUMENT}">` +
    '<sheets><sheet name="Cats" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels':
    `<Relationships xmlns="${PACKAGE}/relationships">` +
    `<Relationship Id="rId1" Type="${DOCUMENT}/worksheet" Target="worksheets/sheet1.xml"/>` +
    `<Relationship Id="rId2" Type="${DOCUMENT}/styles" Target="styles.xml"/></Relationships>`,
  'xl/styles.xml':
    `<styleSheet xmlns="${SPREADSHEET}">` +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
    '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>' +
    '<cellXfs count="2"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/></cellXfs></styleSheet>',
};

/** Widths in letters. */
const NARROWEST = 7;
const WIDEST = 60;

/** Control characters are not allowed in these files, not even escaped. */
// eslint-disable-next-line no-control-regex
const FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

function escape(text: string): string {
  return text.replace(FORBIDDEN, '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

/** The letters of a column, such as `AB`. */
function columnName(index: number): string {
  const last = String.fromCharCode(65 + (index % 26));
  return index < 26 ? last : columnName(Math.floor(index / 26) - 1) + last;
}

function writeCell(value: CellValue, style: number): string {
  if (typeof value === 'number') return `<c s="${style}"><v>${value}</v></c>`;
  return value ? `<c s="${style}" t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>` : '<c/>';
}

function writeRow(cells: readonly CellValue[], style = 0): string {
  return `<row>${cells.map((value) => writeCell(value, style)).join('')}</row>`;
}

function writeWidths({ headings, rows }: Sheet): string {
  const columns = headings.map((heading, i) => {
    const longest = Math.max(heading.length + 3, ...rows.map((row) => String(row[i] ?? '').length));
    const width = Math.min(WIDEST, Math.max(NARROWEST, longest + 1));
    return `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`;
  });
  return `<cols>${columns.join('')}</cols>`;
}

/** Headings and names stay in view when scrolling, and every column can be filtered. */
function writeSheet(sheet: Sheet): string {
  const { headings, rows } = sheet;
  const range = `A1:${columnName(headings.length - 1)}${rows.length + 1}`;
  return (
    `<worksheet xmlns="${SPREADSHEET}"><sheetViews><sheetView workbookViewId="0">` +
    '<pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>' +
    `${writeWidths(sheet)}<sheetData>${writeRow(headings, 1)}${rows.map((row) => writeRow(row)).join('')}</sheetData>` +
    `<autoFilter ref="${range}"/></worksheet>`
  );
}

/** Writes an Excel file with one sheet. */
export function writeXlsx(sheet: Sheet): Uint8Array<ArrayBuffer> {
  const files = { ...FIXED_FILES, 'xl/worksheets/sheet1.xml': writeSheet(sheet) };
  return zipSync(Object.fromEntries(Object.entries(files).map(([path, xml]) => [path, strToU8(HEADER + xml)])));
}
