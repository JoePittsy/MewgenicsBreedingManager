import type { KeyboardEvent } from 'react';
import type { Cat } from '../../core/model/cat';
import { toggleMark } from '../../state/notesStore';
import { clearSelection, selectCats, useViewStore } from '../../state/viewStore';
import { MARK_KEYS } from '../marks/markNames';

const PAGE = 10;

function findNext(key: string, current: number, last: number): number | null {
  const targets: Record<string, number> = {
    ArrowUp: current - 1,
    ArrowDown: current + 1,
    PageUp: current - PAGE,
    PageDown: current + PAGE,
    Home: 0,
    End: last,
  };
  const target = targets[key];
  return target === undefined || last < 0 ? null : Math.min(Math.max(target, 0), last);
}

/** Arrow keys move through the cats, Escape lets go of them, and B, M and P switch their marks on and off. */
export function useGridKeys(items: readonly { cat: Cat }[]) {
  return (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') clearSelection();
    const { lastClicked, selected } = useViewStore.getState();
    const current = items.findIndex(({ cat }) => cat.key === lastClicked);
    const next = findNext(event.key, current, items.length - 1);
    const item = next === null ? undefined : items[next];
    if (next !== null && item) {
      event.preventDefault();
      selectCats([item.cat.key]);
    }
    const mark = MARK_KEYS[event.key.toLowerCase()];
    if (mark) toggleMark(items.filter(({ cat }) => selected.has(cat.key)).map(({ cat }) => cat.id), mark);
  };
}
