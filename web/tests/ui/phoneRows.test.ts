import { describe, expect, it } from 'vitest';
import type { GridColumn } from '../../src/ui/table/column';
import { type PhonePlace, toPhoneRows } from '../../src/ui/table/phoneRows';

type Column = GridColumn<object, null>;

function column(id: string, phonePlace?: PhonePlace): Column {
  return { id, name: id.toUpperCase(), width: 50, phonePlace, sortValue: () => null };
}

const CAT = column('name', 'cat');
const STATS = [column('STR', 'stat'), column('DEX', 'stat')];
const TOTAL = column('total', 'end');
const SCORE = column('score', 'end');
const LIBIDO = column('libido');

const idsOf = (columns: readonly Column[]) => columns.map(({ id }) => id);

describe('toPhoneRows', () => {
  it('leaves out columns without a place', () => {
    const { columns, lines } = toPhoneRows([CAT, ...STATS, TOTAL, LIBIDO], 'total');
    expect(idsOf(columns)).toEqual(['name', 'STR', 'DEX', 'total']);
    expect(lines).toHaveLength(2);
  });

  it('shows what the table is sorted by as a note, with its name', () => {
    const { columns, lines } = toPhoneRows([CAT, ...STATS, TOTAL, LIBIDO], 'libido');
    expect(columns.at(-2)).toMatchObject({ id: 'libido', phonePlace: 'note', phoneLabel: 'LIBIDO' });
    expect(lines).toHaveLength(3);
  });

  it('gives a place wanted by two columns to the one the table is sorted by, or else the first', () => {
    const all = [CAT, TOTAL, SCORE];
    expect(idsOf(toPhoneRows(all, 'score').columns)).toEqual(['name', 'score']);
    expect(idsOf(toPhoneRows(all, undefined).columns)).toEqual(['name', 'total']);
  });

  it('puts the places in one order, whatever the order of the columns', () => {
    expect(idsOf(toPhoneRows([CAT, SCORE, ...STATS], 'STR').columns)).toEqual(['name', 'STR', 'DEX', 'score']);
  });

  it('knows how many cats are on each row', () => {
    expect(toPhoneRows([CAT, TOTAL], undefined).hasTwoCats).toBe(false);
    expect(toPhoneRows([CAT, column('b', 'partner'), TOTAL], undefined).hasTwoCats).toBe(true);
  });
});
