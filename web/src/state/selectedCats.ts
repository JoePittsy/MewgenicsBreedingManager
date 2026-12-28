import { useMemo } from 'react';
import type { Cat } from '../core/model/cat';
import { useSaveStore } from './saveStore';
import { useViewStore } from './viewStore';

/** The selected cats that are still in the save. */
export function useSelectedCats(): readonly Cat[] {
  const selected = useViewStore((state) => state.selected);
  const catsByKey = useSaveStore((state) => state.open?.catsByKey);
  return useMemo(() => [...selected].map((key) => catsByKey?.get(key)).filter((cat) => cat !== undefined), [selected, catsByKey]);
}

/** The selected cat, when there is exactly one. */
export function useFocusedCat(): Cat | null {
  const cats = useSelectedCats();
  return cats.length === 1 ? (cats[0] ?? null) : null;
}
