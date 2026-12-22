import type { KeyboardEvent, RefObject } from 'react';
import { toggleMark } from '../../state/notesStore';
import { selectCats, useViewStore } from '../../state/viewStore';
import type { Mark } from '../../storage/notes';
import type { Row } from './row';
import { HEADER_HEIGHT, ROW_HEIGHT } from './sizes';

const PAGE = 15;
const MARK_KEYS: Record<string, Mark> = { b: 'blocked', m: 'mustBreed', p: 'pinned' };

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

function scrollToRow(scroller: HTMLElement, index: number): void {
  const top = index * ROW_HEIGHT;
  const bottom = top + ROW_HEIGHT + HEADER_HEIGHT;
  if (top < scroller.scrollTop) scroller.scrollTop = top;
  else if (bottom > scroller.scrollTop + scroller.clientHeight) scroller.scrollTop = bottom - scroller.clientHeight;
}

/** Arrow keys move through the cats, and B, M and P switch their marks on and off. */
export function useTableKeys(scroller: RefObject<HTMLElement | null>, rows: readonly Row[]) {
  return (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { lastClicked, selected } = useViewStore.getState();
    const current = rows.findIndex((row) => row.cat.key === lastClicked);
    const next = findNext(event.key, current, rows.length - 1);
    const row = next === null ? undefined : rows[next];
    if (next !== null && row) {
      event.preventDefault();
      selectCats([row.cat.key]);
      if (scroller.current) scrollToRow(scroller.current, next);
    }
    const mark = MARK_KEYS[event.key.toLowerCase()];
    if (mark) toggleMark(rows.filter(({ cat }) => selected.has(cat.key)).map(({ cat }) => cat.id), mark);
  };
}
