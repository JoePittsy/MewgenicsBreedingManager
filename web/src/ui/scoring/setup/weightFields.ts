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
      { key: 'statTotal', label: 'Highest stat total', hint: 'The lowest total gets none, and the rest something between' },
      { key: 'rareSeven', label: 'Each rare 7', hint: 'Doubled for the only cat with a 7 in that stat' },
      limit('rareUpTo', 'Rare up to this many cats', 'Worth less and less beyond this'),
      { key: 'highStat', label: 'Each high stat' },
      limit('highFrom', 'High from'),
      { key: 'outclassed', label: 'Outclassed', hint: 'When other cats have all the same 7s and more' },
      limit('outclassedBy', 'In full from this many better cats'),
      { key: 'lowCharisma', label: 'Low charisma', hint: 'For a charisma of 4, and double below that' },
    ],
  ],
  [
    'Traits',
    [
      { key: 'topTrait', label: 'Top trait', hint: 'Shared by the cats that have it. Doubled for the only one' },
      { key: 'goodTrait', label: 'Good trait', hint: 'Shared by the cats that have it. Doubled for the only one' },
      { key: 'badTrait', label: 'Bad trait', hint: 'In full for every cat that has it' },
    ],
  ],
  [
    'Risk to kittens',
    [
      { key: 'safeGenes', label: 'Low average risk', hint: 'Of a new disorder or birth defect, with the cats in scope' },
      limit('safeUpTo', 'Low up to (%)'),
      { key: 'riskyGenes', label: 'Higher risk' },
      limit('riskScale', 'Share for each % over', 'At 10, a risk that is 5% over the limit gets half the points'),
    ],
  ],
  [
    'Nature',
    [
      { key: 'oldAge', label: 'Old age', hint: 'Given again every three days' },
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
      { key: 'loverInScope', label: 'Loves a cat in scope' },
      { key: 'loverInRoom', label: 'Loves a cat in the same room' },
      { key: 'rivalInScope', label: 'Each rival in scope' },
      { key: 'rivalInRoom', label: 'Each rival in the same room' },
    ],
  ],
];
