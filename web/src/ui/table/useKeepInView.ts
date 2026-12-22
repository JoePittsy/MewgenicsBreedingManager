import { type RefObject, useEffectEvent, useLayoutEffect } from 'react';
import { HEADER_HEIGHT } from './sizes';

function scrollToRow(scroller: HTMLElement, index: number, rowHeight: number): void {
  const top = index * rowHeight;
  const bottom = top + rowHeight + HEADER_HEIGHT;
  if (top < scroller.scrollTop) scroller.scrollTop = top;
  else if (bottom > scroller.scrollTop + scroller.clientHeight) scroller.scrollTop = bottom - scroller.clientHeight;
}

interface KeepInView {
  scroller: RefObject<HTMLElement | null>;
  /** Key of the row to keep in view. */
  current: string | null;
  /** Index of that row, or -1 if it isn't in the list. */
  findCurrent(): number;
  rowHeight: number;
}

/**
 * Scrolls to the row that was chosen last, whether it was reached with the arrow keys, chosen on another page, or
 * covered up as its details opened. Leaves the list alone when only the order or the rows in it change.
 */
export function useKeepInView({ scroller, current, findCurrent, rowHeight }: KeepInView): void {
  const show = useEffectEvent(() => {
    const index = findCurrent();
    if (scroller.current && index >= 0) scrollToRow(scroller.current, index, rowHeight);
  });
  useLayoutEffect(() => {
    if (current !== null) show();
  }, [current]);
}
