import type { Weights } from '../../../core/scoring/weights';

interface WeightField {
  key: keyof Weights;
  label: string;
  hint?: string;
  /** A limit that decides when the points above it are given, rather than points of its own. */
  isLimit?: boolean;
}

const limit = (key: keyof Weights, label: string, hint?: string): WeightField => ({ key, label, hint, isLimit: true });

export const WEIGHT_GROUPS: readonly (readonly [title: string, fields: readonly WeightField[]])[] = [
  [
    'Stats',
    [
      { key: 'statTotal', label: 'Highest stat total', hint: 'Down to 0 for the lowest' },
      { key: 'rareSeven', label: 'Each rare 7', hint: 'Doubled if only one cat has it' },
      limit('rareUpTo', 'Rare if at most this many have it', 'Worth less beyond this'),
      { key: 'highStat', label: 'Each high stat' },
      limit('highFrom', 'High means at least'),
      { key: 'outclassed', label: 'Beaten on 7s', hint: 'Other cats have the same 7s and more' },
      limit('outclassedBy', 'Full points if this many beat it'),
      { key: 'lowCharisma', label: 'Low charisma', hint: 'At 4, doubled below' },
    ],
  ],
  [
    'Traits',
    [
      { key: 'topTrait', label: 'Top trait', hint: 'Shared by cats with it, double if only one' },
      { key: 'goodTrait', label: 'Good trait', hint: 'Shared by cats with it, double if only one' },
      { key: 'badTrait', label: 'Bad trait', hint: 'Full points for every cat with it' },
    ],
  ],
  [
    'Risk to kittens',
    [
      { key: 'safeGenes', label: 'Low average risk', hint: 'Of a new disorder or defect, with the group' },
      limit('safeUpTo', 'Low means at most (%)'),
      { key: 'riskyGenes', label: 'Higher risk' },
      limit('riskScale', '% of points for each 1% over', 'At 10, 5% over gets half'),
    ],
  ],
  [
    'Nature',
    [
      { key: 'oldAge', label: 'Old age', hint: 'Again every 3 days' },
      limit('oldFrom', 'Older than'),
      { key: 'lowAggression', label: 'Low aggression' },
      { key: 'highAggression', label: 'High aggression' },
      { key: 'lowLibido', label: 'Low libido' },
      { key: 'highLibido', label: 'High libido' },
      { key: 'unknownSex', label: 'Can breed with either sex' },
      { key: 'bi', label: 'Bi' },
      { key: 'gay', label: 'Gay' },
    ],
  ],
  [
    'Relations',
    [
      { key: 'loverInScope', label: 'Loves a cat in the group' },
      { key: 'loverInRoom', label: 'Loves a cat in the same room' },
      { key: 'rivalInScope', label: 'Each rival in the group' },
      { key: 'rivalInRoom', label: 'Each rival in the same room' },
    ],
  ],
];
