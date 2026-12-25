import { memoizeLast } from '../core/memoizeLast';
import type { Cat } from '../core/model/cat';
import type { Recommendations } from '../core/recommendations/recommend';
import { useRecommendations } from './recommendations';
import { useCats } from './visibleCats';

/** Cats that the site says should leave the house. */
export interface Leaving {
  donate: readonly Cat[];
  adventure: readonly Cat[];
}

const findLeaving = memoizeLast(({ donate, adventure }: Recommendations, isPartyOut: boolean): Leaving => {
  return { donate: donate.map(({ cat }) => cat), adventure: isPartyOut ? [] : adventure.map(({ cat }) => cat) };
});

/** Who to donate, and who to send on an adventure if nobody is on one. */
export function useLeaving(): Leaving {
  const isPartyOut = useCats().some(({ status }) => status === 'adventure');
  return findLeaving(useRecommendations(), isPartyOut);
}
