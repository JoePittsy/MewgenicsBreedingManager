import type { ReactNode } from 'react';
import { ageOf } from '../../core/cats/age';
import { abilityName, displayName, passiveName } from '../../core/cats/displayNames';
import type { SortValue } from '../../core/cats/sorting';
import { personalityLevel } from '../../core/cats/traitLevels';
import { STATS, sumStats } from '../../core/model/stats';
import { labelMutations } from '../../core/mutations/labels';
import { placeName } from '../shared/placeName';
import { StatValue } from '../shared/StatValue';
import { GenderIcon, Marks, Relationships, Tags } from './cells';
import { nameOf, type Row, type RowContext, shownStats } from './row';

export interface Column {
  id: string;
  /** Full name, used in the column menu and as the heading's tooltip. */
  name: string;
  /** Shorter heading, where the full name does not fit. */
  heading?: string;
  width: number;
  /** Always shown. */
  isFixed?: boolean;
  /** Numbers read best with the highest first. */
  startDescending?: boolean;
  sortValue(row: Row, context: RowContext): SortValue;
  /** Leave out to show the sort value as text. */
  render?(row: Row, context: RowContext): ReactNode;
}

function percent(value: number): string {
  return `${Math.round(value * 1_000) / 10}%`;
}

const STAT_COLUMNS = STATS.map((stat, i): Column => {
  const sortValue: Column['sortValue'] = ({ cat }, context) => shownStats(cat, context)[i] ?? null;
  return {
    id: stat,
    name: stat,
    width: 48,
    startDescending: true,
    sortValue,
    render: (row, context) => <StatValue value={Number(sortValue(row, context))} />,
  };
});

function listAbilities({ cat }: Row): string {
  const passives = cat.passives.map((id, i) => passiveName(id, cat.passiveTiers[i] ?? 1));
  return [...cat.abilities.map(abilityName), ...passives, ...cat.disorders.map(displayName)].join(', ');
}

function listParents({ cat }: Row, context: RowContext): string {
  return cat.parents.map((key) => nameOf(key, context)).filter(Boolean).join(' and ');
}

export const COLUMNS: readonly Column[] = [
  { id: 'name', name: 'Name', width: 136, isFixed: true, sortValue: ({ cat }) => cat.name },
  {
    id: 'gender',
    name: 'Gender',
    heading: 'Sex',
    width: 44,
    sortValue: ({ cat }) => cat.gender,
    render: ({ cat }) => <GenderIcon gender={cat.gender} />,
  },
  {
    id: 'marks',
    name: 'Marks',
    width: 60,
    startDescending: true,
    sortValue: ({ note }) => note.marks.length,
    render: ({ note }) => <Marks marks={note.marks} />,
  },
  { id: 'place', name: 'Place', width: 116, sortValue: ({ cat }) => placeName(cat) },
  { id: 'age', name: 'Age', width: 48, sortValue: ({ cat }, { today }) => ageOf(cat, today) },
  ...STAT_COLUMNS,
  {
    id: 'total',
    name: 'Stat total',
    heading: 'Total',
    width: 60,
    startDescending: true,
    sortValue: ({ cat }, context) => sumStats(shownStats(cat, context)),
  },
  { id: 'abilities', name: 'Abilities', width: 280, sortValue: listAbilities },
  {
    id: 'mutations',
    name: 'Mutations',
    width: 220,
    sortValue: ({ cat }) => labelMutations([...cat.mutations, ...cat.defects]).join(', '),
  },
  {
    id: 'relationships',
    name: 'Loves and hates',
    width: 180,
    sortValue: ({ cat }, context) => nameOf(cat.loverKey, context) || nameOf(cat.haterKey, context),
    render: ({ cat }, context) => (
      <Relationships lover={nameOf(cat.loverKey, context)} hater={nameOf(cat.haterKey, context)} />
    ),
  },
  {
    id: 'tags',
    name: 'Tags',
    width: 140,
    sortValue: ({ note }, { tags }) => note.tags.map((id) => tags.get(id)?.name ?? '').join(', '),
    render: ({ note }, { tags }) => <Tags ids={note.tags} tags={tags} />,
  },
  { id: 'generation', name: 'Generation', heading: 'Gen', width: 52, sortValue: ({ cat }) => cat.generation },
  {
    id: 'inbreeding',
    name: 'Inbreeding',
    heading: 'Inbred',
    width: 68,
    sortValue: ({ cat }) => cat.inbreeding,
    render: ({ cat }) => percent(cat.inbreeding),
  },
  { id: 'className', name: 'Class', width: 100, sortValue: ({ cat }) => cat.className },
  { id: 'sexuality', name: 'Sexuality', width: 80, sortValue: ({ cat }) => cat.sexuality },
  {
    id: 'libido',
    name: 'Libido',
    width: 72,
    sortValue: ({ cat }) => cat.libido,
    render: ({ cat }) => personalityLevel(cat.libido),
  },
  {
    id: 'aggression',
    name: 'Aggression',
    width: 92,
    sortValue: ({ cat }) => cat.aggression,
    render: ({ cat }) => personalityLevel(cat.aggression),
  },
  { id: 'parents', name: 'Parents', width: 200, sortValue: listParents },
];
