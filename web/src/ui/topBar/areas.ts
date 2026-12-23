import type { Page } from '../../state/viewStore';
import type { AreaIconName } from './AreaIcon';

interface Area {
  name: string;
  icon: AreaIconName;
  /** The page that opens first. */
  start: Page;
  /** Those without a name have no tab, as they are opened from somewhere else. */
  pages: readonly (readonly [page: Page, name: string | null])[];
}

/** How the site is divided up. */
export const AREAS: readonly Area[] = [
  {
    name: 'Today',
    icon: 'sun',
    start: 'today',
    pages: [
      ['today', 'At a glance'],
      ['adventure', 'Adventure'],
      ['recommendations', 'Keep or donate'],
    ],
  },
  {
    name: 'Cats',
    icon: 'cat',
    start: 'roster',
    pages: [
      ['roster', 'All cats'],
      ['scoring', 'Scoring'],
      ['familyTree', null],
    ],
  },
  {
    name: 'Breeding',
    icon: 'heart',
    start: 'pairs',
    pages: [
      ['pairs', 'Best pairs'],
      ['mutationPlanner', 'For a trait'],
      ['perfectPlanner', 'Perfect 7'],
    ],
  },
  {
    name: 'House',
    icon: 'house',
    start: 'rooms',
    pages: [
      ['rooms', 'Rooms'],
      ['furniture', 'Furniture'],
    ],
  },
];

export function findArea(page: Page): Area | undefined {
  return AREAS.find(({ pages }) => pages.some(([id]) => id === page));
}
