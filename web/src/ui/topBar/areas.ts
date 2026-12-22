import type { Page } from '../../state/viewStore';

interface Area {
  name: string;
  /** The page that opens first. */
  start: Page;
  pages: readonly (readonly [Page, string])[];
}

/** How the site is divided up. */
export const AREAS: readonly Area[] = [
  {
    name: 'Cats',
    start: 'roster',
    pages: [
      ['roster', 'All cats'],
      ['recommendations', 'What to do'],
      ['scoring', 'Scoring'],
      ['familyTree', 'Family tree'],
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
    start: 'roomOptimizer',
    pages: [
      ['roomOptimizer', 'Rooms'],
      ['furniture', 'Furniture'],
    ],
  },
];

export function findArea(page: Page): Area | undefined {
  return AREAS.find(({ pages }) => pages.some(([id]) => id === page));
}
