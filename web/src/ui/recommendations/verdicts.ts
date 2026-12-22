import { type Action, ACTIONS, type Recommendation, type Recommendations } from '../../core/recommendations/recommend';
import type { Cat } from '../../core/model/cat';
import type { Tone } from '../shared/tones';

/** What to do with a cat, in a few words. There is nothing to say about most cats. */
export const VERDICTS: Record<Action, readonly [text: string, tone: Tone] | null> = {
  keep: ['Keep for breeding', 'good'],
  adventure: ['Send on an adventure', 'warn'],
  donate: ['Donate', 'bad'],
  none: null,
};

/** What is recommended for a cat, or null if it isn't in the house. */
export function findRecommendation(groups: Recommendations, cat: Cat): (Recommendation & { action: Action }) | null {
  for (const action of ACTIONS) {
    const item = groups[action].find((recommendation) => recommendation.cat === cat);
    if (item) return { ...item, action };
  }
  return null;
}
