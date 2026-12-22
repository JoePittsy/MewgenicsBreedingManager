import type { Page } from '../../state/viewStore';

interface Area {
  name: string;
  /** The page that opens first. */
  start: Page;
  /** Those without a name have no tab, as they are opened from somewhere else. */
  pages: readonly (readonly [page: Page, name: string | null])[];
}

/** How the site is divided up. */
export const AREAS: readonly Area[] = [
  {
    name: 'Today',
    start: 'today',
    pages: [
      ['today', 'At a glance'],
      ['recommendations', 'Keep or donate'],
    ],
  },
  {
    name: 'Cats',
    start: 'roster',
    pages: [
      ['roster', 'All cats'],
      ['scoring', 'Scoring'],
      ['familyTree', null],
    ],
  },
  {
    name: 'Breeding',
    start: 'pairs',
    pages: [
      ['pairs', 'Best pairs'],
      ['mutationPlanner', 'For a trait'],
      ['perfectPlanner', 'Perfect 7'],
    ],
  },
  {
    name: 'House',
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
