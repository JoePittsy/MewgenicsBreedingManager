import { ageOf } from '../../core/cats/age';
import { GENDER_NAMES, placeOf } from '../../core/cats/labels';
import { STATS, sumStats } from '../../core/model/stats';
import { Labels } from '../marks/Labels';
import { StatIcon } from '../shared/StatIcon';
import { STAT_NAMES } from '../shared/statNames';
import { statTone } from '../shared/tones';
import { CatCell } from './CatCell';
import type { Column } from './column';
import { shownStats } from './row';

/** Always shown, and holds the sex, the age and the marks as well. */
export const NAME_COLUMN: Column = {
  id: 'name',
  name: 'Name',
  heading: 'Cat',
  width: 282,
  phonePlace: 'cat',
  sortValue: ({ cat }) => cat.name,
  render: ({ cat, note }, { today, tags, smallRows }) => {
    const age = ageOf(cat, today);
    return (
      <CatCell cat={cat} facts={[GENDER_NAMES[cat.gender], age === null ? '' : `age ${age}`]} isSmall={smallRows}>
        <Labels note={note} tags={tags} />
      </CatCell>
    );
  },
};

export const STAT_COLUMNS = STATS.map((stat, i): Column => {
  const valueOf: Column['sortValue'] = ({ cat }, context) => shownStats(cat, context)[i] ?? null;
  return {
    id: stat,
    name: STAT_NAMES[stat],
    heading: <StatIcon stat={stat} />,
    width: 50,
    phonePlace: 'stat',
    isCentred: true,
    startDescending: true,
    sortValue: valueOf,
    tone: (row, context) => statTone(Number(valueOf(row, context))),
  };
});

export const TOTAL_COLUMN: Column = {
  id: 'total',
  name: 'Stat total',
  heading: 'Total',
  width: 66,
  phonePlace: 'end',
  isCentred: true,
  isStrong: true,
  startDescending: true,
  sortValue: ({ cat }, context) => sumStats(shownStats(cat, context)),
};

/** Set up on the scoring page. Only cats in the house have one. */
export const SCORE_COLUMN: Column = {
  id: 'score',
  name: 'Score',
  width: 70,
  phonePlace: 'end',
  isCentred: true,
  isStrong: true,
  startDescending: true,
  sortValue: ({ cat }, { scores }) => scores.get(cat.key) ?? null,
  text: ({ cat }, { scores }) => scores.get(cat.key)?.toFixed(1) ?? '',
};

export const ROOM_COLUMN: Column = {
  id: 'room',
  name: 'Room',
  width: 112,
  sortValue: ({ cat }) => placeOf(cat),
  tone: ({ cat }) => (cat.status === 'house' ? undefined : 'quiet'),
};

/** Shown as part of the name, but worth sorting by, and a column of their own in exports. */
export const NAME_PARTS: readonly Column[] = [
  { id: 'gender', name: 'Sex', width: 0, sortValue: ({ cat }) => GENDER_NAMES[cat.gender] },
  { id: 'age', name: 'Age', width: 0, sortValue: ({ cat }, { today }) => ageOf(cat, today) },
  {
    id: 'tags',
    name: 'Tags',
    width: 0,
    sortValue: ({ note }, { tags }) => note.tags.map((id) => tags.get(id)?.name ?? '').join(', '),
  },
];
