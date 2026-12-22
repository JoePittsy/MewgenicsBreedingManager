import { inbreedingLevel, personalityLevel } from '../../core/cats/traitLevels';
import { levelTone } from '../shared/tones';
import { abilitiesText, classText, mutationsText, parentsText, relationsText } from './cellText';
import type { Column } from './column';
import type { Row } from './row';

/** A number shown as a word, such as `low`, but still sorted by the number. */
function levelColumn(id: string, name: string, valueOf: (row: Row) => number | null, toLevel: (value: number) => string): Column {
  const text = (row: Row) => {
    const value = valueOf(row);
    return value === null ? '' : toLevel(value);
  };
  return { id, name, width: 100, isCentred: true, sortValue: valueOf, text, tone: (row) => levelTone(text(row)) };
}

/** Columns the player can add to the list, in the order they are shown. */
export const TRAIT_COLUMNS: readonly Column[] = [
  { id: 'abilities', name: 'Abilities', width: 180, isLong: true, sortValue: ({ cat }) => abilitiesText(cat) },
  { id: 'mutations', name: 'Mutations', width: 200, isLong: true, sortValue: ({ cat }) => mutationsText(cat) },
  {
    id: 'className',
    name: 'Class',
    width: 100,
    phonePlace: 'note',
    phoneLabel: 'Class',
    sortValue: ({ cat }, context) => classText(cat, context),
    tone: ({ cat }) => (cat.className ? 'quiet' : undefined),
  },
  { id: 'relations', name: 'Relations', width: 200, isLong: true, sortValue: ({ cat }, context) => relationsText(cat, context) },
  levelColumn('aggression', 'Aggression', ({ cat }) => cat.aggression, personalityLevel),
  levelColumn('libido', 'Libido', ({ cat }) => cat.libido, personalityLevel),
  levelColumn('inbreeding', 'Inbreeding', ({ cat }) => cat.inbreeding, inbreedingLevel),
  { id: 'sexuality', name: 'Sexuality', width: 96, isCentred: true, sortValue: ({ cat }) => cat.sexuality },
  { id: 'parents', name: 'Parents', width: 180, isLong: true, sortValue: ({ cat }, context) => parentsText(cat, context) },
  { id: 'generation', name: 'Generation', width: 100, isCentred: true, sortValue: ({ cat }) => cat.generation },
];
