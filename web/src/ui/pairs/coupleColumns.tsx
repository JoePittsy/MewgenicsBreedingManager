import type { Couple } from '../../core/breeding/couples';
import { whyNotPair } from '../../core/breeding/match';
import { GENDER_NAMES, placeOf, roomName } from '../../core/cats/labels';
import type { Cat } from '../../core/model/cat';
import { CatCell } from '../table/CatCell';
import type { GridColumn } from '../table/column';

type CoupleColumn = GridColumn<Couple, null>;

function catColumn(id: 'lover' | 'loved', name: string): CoupleColumn {
  const render = (cat: Cat) => <CatCell cat={cat} facts={[GENDER_NAMES[cat.gender], placeOf(cat)]} />;
  return {
    id,
    name,
    width: 250,
    phonePlace: id === 'lover' ? 'cat' : 'partner',
    sortValue: (couple) => couple[id].name,
    render: (couple) => render(couple[id]),
  };
}

function describeHome({ lover, loved, livesTogether }: Couple): string {
  if (livesTogether) return `Together in ${roomName(lover.room)}`;
  return loved.status === 'gone' ? `${loved.name} is gone` : 'Apart';
}

export const COUPLE_COLUMNS: readonly CoupleColumn[] = [
  catColumn('lover', 'Cat'),
  catColumn('loved', 'Loves'),
  {
    id: 'love',
    name: 'Love',
    width: 100,
    phonePlace: 'under',
    sortValue: ({ isMutual }) => (isMutual ? 'Mutual' : 'One way'),
    tone: ({ isMutual }) => (isMutual ? 'good' : 'quiet'),
  },
  {
    id: 'home',
    name: 'Home',
    width: 180,
    phonePlace: 'note',
    sortValue: describeHome,
    tone: ({ loved, livesTogether }) => (loved.status === 'gone' || livesTogether ? 'quiet' : 'warn'),
  },
  {
    id: 'problem',
    name: 'Problems',
    width: 260,
    isLong: true,
    sortValue: ({ lover, loved }) => (loved.status === 'gone' ? '' : whyNotPair(lover, loved)),
  },
];
