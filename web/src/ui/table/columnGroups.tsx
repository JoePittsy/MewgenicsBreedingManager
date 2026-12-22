import { inbreedingLevel, personalityLevel } from '../../core/cats/traitLevels';
import { STATS } from '../../core/model/stats';
import type { Mark } from '../../storage/notes';
import { levelTone, statTone } from '../shared/tones';
import { MarkBox } from './cells';
import type { Column } from './column';
import { type Row, shownStats } from './row';

export const STAT_COLUMNS = STATS.map((stat, i): Column => {
  const valueOf: Column['sortValue'] = ({ cat }, context) => shownStats(cat, context)[i] ?? null;
  return {
    id: stat,
    name: stat,
    width: 40,
    isCentred: true,
    startDescending: true,
    sortValue: valueOf,
    tone: (row, context) => statTone(Number(valueOf(row, context))),
  };
});

function markColumn(mark: Mark, name: string, heading: string): Column {
  return {
    id: mark,
    name,
    heading,
    width: 46,
    use: mark === 'pinned' ? 'always' : 'breeding',
    isCentred: true,
    startDescending: true,
    sortValue: ({ note }) => Number(note.marks.includes(mark)),
    text: ({ note }) => (note.marks.includes(mark) ? 'Yes' : ''),
    render: ({ cat, note }) => <MarkBox catId={cat.id} mark={mark} name={name} isOn={note.marks.includes(mark)} />,
  };
}

export const MARK_COLUMNS: readonly Column[] = [
  markColumn('blocked', 'Breeding block', 'Block'),
  markColumn('mustBreed', 'Must breed', 'Must'),
  markColumn('pinned', 'Pinned', 'Pin'),
];

/** A number shown as a word, such as `low`, but still sorted by the number. */
function levelColumn(id: string, name: string, valueOf: (row: Row) => number | null, toLevel: (value: number) => string): Column {
  const text = (row: Row) => {
    const value = valueOf(row);
    return value === null ? '' : toLevel(value);
  };
  return { id, name, width: 70, isCentred: true, sortValue: valueOf, text, tone: (row) => levelTone(text(row)) };
}

export const LEVEL_COLUMNS: readonly Column[] = [
  { ...levelColumn('aggression', 'Aggression', ({ cat }) => cat.aggression, personalityLevel), width: 74 },
  { ...levelColumn('libido', 'Libido', ({ cat }) => cat.libido, personalityLevel), use: 'breeding' },
  { ...levelColumn('inbreeding', 'Inbreeding', ({ cat }) => cat.inbreeding, inbreedingLevel), use: 'breeding', heading: 'Inbred' },
];
