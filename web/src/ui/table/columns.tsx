import { ageOf } from '../../core/cats/age';
import { GENDER_LETTERS, roomName, STATUS_NAMES } from '../../core/cats/labels';
import { paletteRow } from '../../core/look/look';
import type { CatStatus } from '../../core/model/cat';
import { sumStats } from '../../core/model/stats';
import { CatPicture } from '../shared/CatPicture';
import type { Tone } from '../shared/tones';
import { TagSwatches } from './cells';
import { abilitiesText, classText, mutationsText, parentsText, relationsText } from './cellText';
import type { Column } from './column';
import { LEVEL_COLUMNS, MARK_COLUMNS, STAT_COLUMNS } from './columnGroups';
import { shownStats } from './row';

const STATUS_TONES: Record<CatStatus, Tone> = { house: 'good', adventure: 'info', gone: 'muted' };

export const NAME_COLUMN = 'name';

/** Sorting by it puts cats with the same colours together. */
export const PICTURE_COLUMN: Column = {
  id: 'picture',
  name: 'Picture',
  width: 52,
  isPicture: true,
  isCentred: true,
  sortValue: ({ cat }) => paletteRow(cat.look),
  render: ({ cat }) => <CatPicture cat={cat} size={42} />,
};

const IDENTITY_COLUMNS: readonly Column[] = [
  {
    id: NAME_COLUMN,
    name: 'Name',
    width: 140,
    sortValue: ({ cat }) => cat.name,
    tone: ({ cat }, { grader }) => (grader.isExceptional(cat) ? 'exceptional' : undefined),
  },
  {
    id: 'tags',
    name: 'Tags',
    width: 70,
    sortValue: ({ note }, { tags }) => note.tags.map((id) => tags.get(id)?.name ?? '').join(', '),
    render: ({ note }, { tags }) => <TagSwatches ids={note.tags} tags={tags} />,
  },
  { id: 'age', name: 'Age', width: 40, isCentred: true, sortValue: ({ cat }, { today }) => ageOf(cat, today) },
  {
    id: 'gender',
    name: 'Sex',
    width: 38,
    use: 'breeding',
    isCentred: true,
    sortValue: ({ cat }) => GENDER_LETTERS[cat.gender],
  },
  { id: 'room', name: 'Room', width: 104, sortValue: ({ cat }) => roomName(cat.room) },
  {
    id: 'status',
    name: 'Status',
    width: 54,
    isCentred: true,
    sortValue: ({ cat }) => STATUS_NAMES[cat.status],
    tone: ({ cat }) => STATUS_TONES[cat.status],
  },
];

const TRAIT_COLUMNS: readonly Column[] = [
  {
    id: 'sexuality',
    name: 'Sexuality',
    width: 66,
    use: 'breeding',
    isCentred: true,
    sortValue: ({ cat }) => cat.sexuality,
  },
  { id: 'relations', name: 'Relations', width: 190, sortValue: ({ cat }, context) => relationsText(cat, context) },
  { id: 'abilities', name: 'Abilities', width: 240, sortValue: ({ cat }) => abilitiesText(cat) },
  { id: 'mutations', name: 'Mutations', width: 200, sortValue: ({ cat }) => mutationsText(cat) },
  {
    id: 'className',
    name: 'Class',
    width: 90,
    use: 'fightClub',
    isCentred: true,
    sortValue: ({ cat }, context) => classText(cat, context),
    tone: ({ cat }) => (cat.className ? 'quiet' : undefined),
  },
  {
    id: 'generation',
    name: 'Generation',
    heading: 'Gen',
    width: 44,
    use: 'breeding',
    isCentred: true,
    sortValue: ({ cat }) => cat.generation,
  },
  {
    id: 'parents',
    name: 'Parents',
    width: 180,
    use: 'breeding',
    sortValue: ({ cat }, context) => parentsText(cat, context),
  },
];

export const COLUMNS: readonly Column[] = [
  ...IDENTITY_COLUMNS,
  ...MARK_COLUMNS,
  ...STAT_COLUMNS,
  {
    id: 'total',
    name: 'Stat total',
    heading: 'Sum',
    width: 44,
    isCentred: true,
    startDescending: true,
    sortValue: ({ cat }, context) => sumStats(shownStats(cat, context)),
    tone: ({ cat }, { grader }) => (grader.isExceptional(cat) ? 'best' : undefined),
  },
  ...LEVEL_COLUMNS,
  ...TRAIT_COLUMNS,
];
