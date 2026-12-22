import { type KeyboardEvent, type RefObject } from 'react';
import { toggleMark } from '../../state/notesStore';
import { selectCat } from '../../state/viewStore';
import { MARKS } from '../../storage/notes';
import { MARK_STYLES } from '../shared/markStyles';
import type { Row } from './row';
import { HEADER_HEIGHT, ROW_HEIGHT } from './sizes';

const STEPS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -15, PageDown: 15, Home: -Infinity, End: Infinity };

function scrollToRow(scroller: HTMLElement, index: number): void {
  const top = index * ROW_HEIGHT;
  const bottom = top + ROW_HEIGHT + HEADER_HEIGHT;
  if (top < scroller.scrollTop) scroller.scrollTop = top;
  else if (bottom > scroller.scrollTop + scroller.clientHeight) scroller.scrollTop = bottom - scroller.clientHeight;
}

/** Arrow keys move through the cats, and each mark has a letter to switch it on or off. */
export function useTableKeys(scroller: RefObject<HTMLElement | null>, rows: readonly Row[], selectedKey: number | null) {
  return (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const current = rows.findIndex((row) => row.cat.key === selectedKey);
    const step = STEPS[event.key];
    if (step !== undefined && rows.length > 0) {
      event.preventDefault();
      const next = Math.min(Math.max(current + step, 0), rows.length - 1);
      selectCat(rows[next]?.cat.key ?? null);
      if (scroller.current) scrollToRow(scroller.current, next);
      return;
    }
    const mark = MARKS.find((candidate) => MARK_STYLES[candidate].shortcut === event.key.toLowerCase());
    const cat = rows[current]?.cat;
    if (mark && cat) toggleMark(cat.id, mark);
  };
}
