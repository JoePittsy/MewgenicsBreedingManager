import { useMemo } from 'react';
import { findPairs, sortPairs } from '../../core/breeding/findPairs';
import type { Pair } from '../../core/breeding/pair';
import { matchesSearch, toSearchWords } from '../../core/cats/search';
import { familyOf } from '../../core/family/family';
import type { Cat } from '../../core/model/cat';
import { useBreedingMarks } from '../../state/breedingMarks';
import { useBreedingConditions } from '../../state/breedingRoom';
import { usePairsStore } from '../../state/pairsStore';
import { useSaveStore } from '../../state/saveStore';
import { useCats } from '../../state/visibleCats';

/** The cat whose partners are being looked for, or null for the whole house. */
export function usePairFocus(): Cat | null {
  const key = usePairsStore((state) => state.focusKey);
  const cat = useSaveStore((state) => state.open?.catsByKey.get(key ?? -1));
  return cat && cat.status !== 'gone' ? cat : null;
}

function isTaken({ a, b }: Pair): boolean {
  return (a.loverKey !== null && a.loverKey !== b.key) || (b.loverKey !== null && b.loverKey !== a.key);
}

/** Every pair worth having that passes the page's filters, best or safest first. */
export function usePairs(): readonly Pair[] {
  const cats = useCats();
  const focus = usePairFocus();
  const marks = useBreedingMarks();
  const { stimulation } = useBreedingConditions();
  const { view, search, maxRisk, hidesTaken } = usePairsStore();
  const pairs = useMemo(
    () => findPairs({ cats, focus, family: familyOf(cats), stimulation, marks }),
    [cats, focus, stimulation, marks],
  );
  const order = view === 'safest' ? 'safest' : 'best';
  const sorted = useMemo(() => sortPairs(pairs, order, marks), [pairs, order, marks]);
  const words = toSearchWords(search);
  return sorted.filter((pair) => {
    if (pair.risk > maxRisk || (hidesTaken && isTaken(pair))) return false;
    return matchesSearch(pair.b, words) || (!focus && matchesSearch(pair.a, words));
  });
}
